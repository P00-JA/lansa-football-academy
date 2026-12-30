import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AgeCategory, FeeStatus, PaymentMethod, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma.service';
import { PlansService, planEnd } from '../plans/plans.module';

const WHATSAPP_ENV: Record<AgeCategory, string> = {
  AGE_4_9: 'WHATSAPP_GROUP_4_9',
  AGE_10_15: 'WHATSAPP_GROUP_10_15',
  AGE_16_18: 'WHATSAPP_GROUP_16_18',
  AGE_19_PLUS: 'WHATSAPP_GROUP_19_PLUS',
};

/** The age-group WhatsApp invite link configured in backend/.env, if any. */
export function whatsappLink(category: AgeCategory) {
  return process.env[WHATSAPP_ENV[category]] || null;
}

/** Everything about joining, switching and activating plans, shared by players, the admin and payments. */
@Injectable()
export class MembershipService {
  constructor(private p: PrismaService, private plans: PlansService) {}

  /** True once the academy has confirmed this player at least once. */
  async isEnrolled(studentId: string) {
    return (await this.p.registration.count({ where: { studentId, confirmed: true } })) > 0;
  }

  /** Create a registration (and its fee, for paid plans) inside an existing transaction. */
  async createRegistration(tx: Prisma.TransactionClient, studentId: string, planId: string) {
    const plan = await this.plans.getActive(planId);
    const reg = await tx.registration.create({
      data: { studentId, planId: plan.id, plan: plan.name, amount: plan.price },
    });
    if (plan.price > 0) {
      await tx.feePayment.create({
        data: { studentId, registrationId: reg.id, plan: plan.name, amount: plan.price, status: FeeStatus.PENDING, dueDate: new Date() },
      });
    }
    return reg;
  }

  /**
   * An enrolled player picks a (new) plan.
   * - Unconfirmed registration: replaced, with its unpaid fee, so changing your mind doesn't pile up dues.
   * - Confirmed registration: the new plan is added as a renewal / upgrade with its own pending fee.
   * The free trial is only for players who have never been on another plan.
   */
  async changePlan(studentId: string, planId: string) {
    const plan = await this.plans.getActive(planId);
    // Joining needs the academy's approval, so only players it has already confirmed can choose their own plan.
    if (!(await this.isEnrolled(studentId))) {
      throw new BadRequestException('Your place hasn’t been confirmed yet. The academy will contact you.');
    }
    const latest = await this.p.registration.findFirst({
      where: { studentId }, orderBy: { createdAt: 'desc' }, include: { fees: true },
    });

    if (plan.isTrial && latest && latest.planId !== plan.id) {
      throw new BadRequestException('The free trial is only for new players. Please choose a membership plan.');
    }
    if (latest && latest.planId === plan.id && !latest.confirmed) return; // already chosen, awaiting confirmation
    if (latest && !latest.confirmed && latest.fees.some((f) => f.status === FeeStatus.PAID)) {
      throw new BadRequestException('Your payment for the current plan has been received. Please contact the academy to change plans.');
    }

    await this.p.$transaction(async (tx) => {
      if (latest && !latest.confirmed) {
        await tx.feePayment.deleteMany({ where: { registrationId: latest.id, status: FeeStatus.PENDING } });
        await tx.registration.delete({ where: { id: latest.id } });
      }
      await this.createRegistration(tx, studentId, plan.id);
    });
  }

  /**
   * Confirm a registration and set its dates. A renewal starts when the player's current membership ends,
   * so paying early never loses days. Optionally records the fee as paid in the same step.
   */
  async activate(registrationId: string, opts: { startsAt?: Date; payment?: { method: PaymentMethod; reference?: string } } = {}) {
    const reg = await this.p.registration.findUnique({ where: { id: registrationId }, include: { planRef: true, fees: true } });
    if (!reg) throw new NotFoundException('Registration not found');

    const plan = reg.planRef ?? (await this.p.plan.findFirst({ where: { name: reg.plan } }));
    if (!plan) throw new BadRequestException(`The plan "${reg.plan}" no longer exists — ask the player to choose a current plan.`);

    let startsAt = reg.startsAt ?? opts.startsAt;
    if (!startsAt) {
      const running = await this.p.registration.findFirst({
        where: { studentId: reg.studentId, confirmed: true, id: { not: reg.id }, endsAt: { gt: new Date() } },
        orderBy: { endsAt: 'desc' },
      });
      startsAt = running?.endsAt ?? new Date();
    }

    await this.p.$transaction(async (tx) => {
      await tx.registration.update({
        where: { id: reg.id },
        data: { confirmed: true, confirmedAt: reg.confirmedAt ?? new Date(), startsAt, endsAt: planEnd(startsAt, plan) },
      });
      if (opts.payment) {
        await tx.feePayment.updateMany({
          where: { registrationId: reg.id, status: FeeStatus.PENDING },
          data: { status: FeeStatus.PAID, paidAt: new Date(), method: opts.payment.method, providerRef: opts.payment.reference || null },
        });
      }
    });
  }
}
