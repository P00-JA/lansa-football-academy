import { Body, Controller, Get, Post, Req } from '@nestjs/common';
import { IsString, Length } from 'class-validator';
import { Role } from '@prisma/client';
import { Public, Roles } from '../auth/auth.guard';
import { PaymentsService } from './payments.service';

class OrderDto {
  @IsString() @Length(1, 40) feeId: string;
}
class VerifyDto extends OrderDto {
  @IsString() @Length(1, 80) orderId: string;
  @IsString() @Length(1, 80) paymentId: string;
  @IsString() @Length(1, 200) signature: string;
}

@Controller('payments')
export class PaymentsController {
  constructor(private payments: PaymentsService) {}

  /** Lets the website know whether to offer "Pay online". */
  @Public() @Get('config')
  config() {
    return { online: this.payments.enabled };
  }

  @Roles(Role.STUDENT_PARENT) @Post('order')
  order(@Req() req, @Body() d: OrderDto) {
    return this.payments.createOrder(req.user.sub, d.feeId);
  }

  @Roles(Role.STUDENT_PARENT) @Post('verify')
  verify(@Req() req, @Body() d: VerifyDto) {
    return this.payments.verify(req.user.sub, d);
  }
}
