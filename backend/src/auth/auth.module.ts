import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PlansModule } from '../plans/plans.module';
import { MembershipService } from '../membership/membership.service';
import { SmsService } from '../sms/sms.service';
import { PaymentsService } from '../payments/payments.service';
import { PaymentsController } from '../payments/payments.controller';
import { AdminController } from '../admin/admin.controller';

@Module({
  imports: [
    PlansModule,
    JwtModule.registerAsync({
      global: true, // the global AuthGuard needs JwtService too
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = config.get<string>('JWT_SECRET');
        // Refuse to start with a missing or guessable secret: anyone who knows it can forge logins.
        if (!secret || secret.length < 32) {
          throw new Error('JWT_SECRET must be set in backend/.env and be at least 32 characters long.');
        }
        return { secret, signOptions: { expiresIn: '7d' } };
      },
    }),
  ],
  controllers: [AuthController, PaymentsController, AdminController],
  providers: [AuthService, MembershipService, SmsService, PaymentsService],
  exports: [AuthService],
})
export class AuthModule {}
