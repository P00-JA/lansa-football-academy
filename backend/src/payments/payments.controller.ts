import { Body, Controller, Post, Req } from '@nestjs/common';
import { IsString, Length, Matches } from 'class-validator';
import { Transform } from 'class-transformer';
import { Role } from '@prisma/client';
import { Roles } from '../auth/auth.guard';
import { PaymentsService } from './payments.service';

class ClaimDto {
  @IsString() @Length(1, 40) feeId: string;
  @Transform(({ value }) => (typeof value === 'string' ? value.replace(/\s/g, '') : value))
  @Matches(/^[A-Za-z0-9-]{6,40}$/, { message: 'Enter the UPI reference number shown in your payment app' }) reference: string;
}

@Controller('payments')
export class PaymentsController {
  constructor(private payments: PaymentsService) {}

  /** "I've paid": a member sends their UPI reference for the admin to check. */
  @Roles(Role.STUDENT_PARENT) @Post('claim')
  claim(@Req() req, @Body() d: ClaimDto) {
    return this.payments.claim(req.user.sub, d.feeId, d.reference);
  }
}
