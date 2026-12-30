import { BadRequestException, Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { FeeStatus, PaymentMethod, PaymentMode } from '@prisma/client';
import { createHmac, timingSafeEqual } from 'crypto';
import { PrismaService } from '../prisma.service';
import { MembershipService } from '../membership/membership.service';

/**
 * Online payments through Razorpay (UPI, cards, net banking).
 * Switched on by setting RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env;
 * until then parents simply pay at the academy and the admin records it.
 */
@Injectable()
export class PaymentsService {
  private log = new Logger('Payments');
  constructor(private p: PrismaService, private membership: MembershipService) {}

  get enabled() {
    return !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
  }

  /** A pending fee that belongs to this user's player. */
  private async ownFee(userId: string, feeId: string) {
    const fee = await this.p.feePayment.findFirst({ where: { id: feeId, student: { userId } }, include: { student: { include: { user: true } } } });
    if (!fee) throw new NotFoundException('Payment not found');
    if (fee.status !== FeeStatus.PENDING) throw new BadRequestException('This fee has already been paid.');
    if (fee.amount <= 0) throw new BadRequestException('Nothing to pay for this plan.');
    return fee;
  }

  /** Step 1: create a Razorpay order for the fee. The browser opens Razorpay Checkout with it. */
  async createOrder(userId: string, feeId: string) {
    if (!this.enabled) throw new ServiceUnavailableException('Online payment isn’t available yet. Please pay at the academy.');
    const fee = await this.ownFee(userId, feeId);
    if (!(await this.membership.isEnrolled(fee.studentId))) {
      throw new BadRequestException('The academy needs to confirm your place before you pay.');
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + Buffer.from(`${keyId}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64'),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ amount: fee.amount * 100, currency: 'INR', receipt: fee.id, notes: { feeId: fee.id, plan: fee.plan } }),
    });
    if (!res.ok) {
      this.log.error(`Razorpay order failed ${res.status}: ${await res.text()}`);
      throw new ServiceUnavailableException('We couldn’t start the payment. Please try again, or pay at the academy.');
    }
    const order = await res.json();
    await this.p.feePayment.update({ where: { id: fee.id }, data: { providerOrderId: order.id } });

    return {
      keyId, orderId: order.id, amount: order.amount, currency: order.currency,
      description: `${fee.plan} plan — ${fee.student.name}`,
      prefill: { email: fee.student.user?.email, contact: fee.student.user?.phone ?? undefined },
    };
  }

  /**
   * Step 2: the browser sends back Razorpay's signed result. The signature is checked with our secret,
   * so a payment can't be faked from the browser. A verified payment starts a renewal.
   */
  async verify(userId: string, d: { feeId: string; orderId: string; paymentId: string; signature: string }) {
    if (!this.enabled) throw new ServiceUnavailableException('Online payment isn’t available.');
    const fee = await this.ownFee(userId, d.feeId);
    if (!fee.providerOrderId || fee.providerOrderId !== d.orderId) throw new BadRequestException('Payment does not match this fee.');

    if (!PaymentsService.signatureValid(d.orderId, d.paymentId, d.signature, process.env.RAZORPAY_KEY_SECRET)) {
      this.log.warn(`Rejected payment with a bad signature for fee ${fee.id}`);
      throw new BadRequestException('We couldn’t verify this payment. If money was deducted, please contact the academy.');
    }

    await this.p.feePayment.update({
      where: { id: fee.id },
      data: { status: FeeStatus.PAID, paidAt: new Date(), method: PaymentMethod.ONLINE, providerRef: d.paymentId },
    });
    if (fee.registrationId) {
      await this.p.registration.update({ where: { id: fee.registrationId }, data: { paymentMode: PaymentMode.ONLINE } });
      // Payment only activates renewals; a first registration always needs the admin's approval.
      if (await this.membership.isEnrolled(fee.studentId)) await this.membership.activate(fee.registrationId);
    }
    return { paid: true };
  }

  static signatureValid(orderId: string, paymentId: string, signature: string, secret: string) {
    const expected = createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
    const a = Buffer.from(expected);
    const b = Buffer.from(String(signature || ''));
    return a.length === b.length && timingSafeEqual(a, b);
  }
}
