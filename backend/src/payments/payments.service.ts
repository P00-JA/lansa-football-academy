import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { FeeStatus } from '@prisma/client';
import { PrismaService } from '../prisma.service';
import { MembershipService } from '../membership/membership.service';
import { MailService } from '../enquiries/mail.service';

/**
 * Members pay the academy's UPI ID directly and send the reference number.
 * That never marks a fee as paid: the admin checks the money arrived, then presses "Mark paid".
 */
@Injectable()
export class PaymentsService {
  constructor(private p: PrismaService, private membership: MembershipService, private mail: MailService) {}

  async claim(userId: string, feeId: string, reference: string) {
    const fee = await this.p.feePayment.findFirst({ where: { id: feeId, student: { userId } }, include: { student: true } });
    if (!fee) throw new NotFoundException('Payment not found');
    if (fee.status !== FeeStatus.PENDING) throw new BadRequestException('This fee is no longer due.');
    if (!(await this.membership.isEnrolled(fee.studentId))) {
      throw new BadRequestException('The academy needs to confirm your place before you pay.');
    }
    if (fee.claimedRef === reference) return { claimed: true };

    await this.p.feePayment.update({ where: { id: fee.id }, data: { claimedRef: reference, claimedAt: new Date(), claimRejectedRef: null } });
    void this.mail.notifyAcademy(
      `Payment to check: ${fee.student.name}`,
      [
        `${fee.student.name} says they paid Rs ${fee.amount} by UPI for the ${fee.plan} plan.`,
        `UPI reference: ${reference}`,
        `Phone: ${fee.student.phone || '-'}`,
        '',
        'Check that the money has arrived, then mark it as paid in Admin > Fees.',
      ].join('\n'),
    );
    return { claimed: true };
  }
}
