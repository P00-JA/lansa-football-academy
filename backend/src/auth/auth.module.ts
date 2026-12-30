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
import { AdminEnquiriesController, EnquiriesController } from '../enquiries/enquiries.controller';
import { EnquiriesService } from '../enquiries/enquiries.service';
import { MailService } from '../enquiries/mail.service';
import { PlayersController } from '../players/players.controller';
import { PlayersService } from '../players/players.service';
import { SettingsController } from '../settings/settings.controller';
import { CoachProfilesController } from '../coach-profiles/coach-profiles.controller';
import { CoachProfilesService } from '../coach-profiles/coach-profiles.service';
import { SettingsService } from '../settings/settings.service';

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
  controllers: [AuthController, PaymentsController, AdminController, EnquiriesController, AdminEnquiriesController, SettingsController, CoachProfilesController, PlayersController],
  providers: [AuthService, MembershipService, SmsService, PaymentsService, EnquiriesService, MailService, SettingsService, CoachProfilesService, PlayersService],
  exports: [AuthService],
})
export class AuthModule {}
