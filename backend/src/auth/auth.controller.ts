import { Body, Controller, Get, Ip, Post, Req } from '@nestjs/common';
import {
  Equals, IsBoolean, IsDateString, IsEmail, IsIn, IsOptional, IsString, Length, Matches, MaxLength, MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { Role } from '@prisma/client';
import { AuthService } from './auth.service';
import { Public, Roles } from './auth.guard';
import { MembershipService } from '../membership/membership.service';
import { PrismaService } from '../prisma.service';

const trim = ({ value }) => (typeof value === 'string' ? value.trim() : value);
const lower = ({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);
const PHONE = /^\+?[0-9\s()-]{8,18}$/;

class LoginDto {
  @Transform(lower) @IsEmail() email: string;
  @IsString() @MinLength(6) @MaxLength(72) password: string;
}

export class RegisterDto {
  @IsString() @Length(1, 40) planId: string;

  @Transform(trim) @IsString() @Length(2, 80) playerName: string;
  @IsDateString() dateOfBirth: string;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(500) medicalNotes?: string;

  @Transform(trim) @IsOptional() @IsString() @MaxLength(80) guardianName?: string;
  @Transform(trim) @Matches(PHONE, { message: 'Enter a valid phone number' }) phone: string;

  @Transform(lower) @IsEmail({}, { message: 'Enter a valid email address' }) email: string;
  @IsString() @MinLength(8, { message: 'Password must be at least 8 characters' }) @MaxLength(72) password: string;

  @Equals(true, { message: 'Please agree to the academy storing these details' }) consent: boolean;
  @IsOptional() @IsBoolean() photoConsent?: boolean;
}

class OtpRequestDto {
  @Transform(trim) @Matches(PHONE, { message: 'Enter a valid phone number' }) phone: string;
  @IsIn(['LOGIN', 'RESET_PASSWORD']) purpose: 'LOGIN' | 'RESET_PASSWORD';
}

class OtpLoginDto {
  @Transform(trim) @Matches(PHONE, { message: 'Enter a valid phone number' }) phone: string;
  @Transform(trim) @Matches(/^\d{6}$/, { message: 'Enter the 6-digit code' }) code: string;
}

class ResetPasswordDto extends OtpLoginDto {
  @IsString() @MinLength(8, { message: 'Password must be at least 8 characters' }) @MaxLength(72) password: string;
}

class ChangePlanDto {
  @IsString() @Length(1, 40) planId: string;
}

@Controller()
export class AuthController {
  constructor(private s: AuthService, private membership: MembershipService, private p: PrismaService) {}

  @Public() @Post('auth/login')
  login(@Body() d: LoginDto, @Ip() ip: string) {
    return this.s.login(d.email, d.password, ip);
  }

  @Public() @Post('auth/register')
  register(@Body() d: RegisterDto) {
    return this.s.register(d);
  }

  /** Send a 6-digit code by SMS, for logging in or resetting a forgotten password. */
  @Public() @Post('auth/otp/request')
  requestOtp(@Body() d: OtpRequestDto) {
    return this.s.requestOtp(d.phone, d.purpose);
  }

  @Public() @Post('auth/otp/login')
  otpLogin(@Body() d: OtpLoginDto) {
    return this.s.loginWithOtp(d.phone, d.code);
  }

  @Public() @Post('auth/password/reset')
  resetPassword(@Body() d: ResetPasswordDto) {
    return this.s.resetPassword(d.phone, d.code, d.password);
  }

  /** The logged-in user's profile, plan, dates, fee status, rank and latest rating. */
  @Get('auth/me')
  me(@Req() req) {
    return this.s.me(req.user.sub);
  }

  /** A registered player picks a new plan (switch before confirmation, or renew / upgrade after). */
  @Roles(Role.STUDENT_PARENT) @Post('membership/plan')
  async changePlan(@Req() req, @Body() d: ChangePlanDto) {
    const student = await this.p.student.findUnique({ where: { userId: req.user.sub } });
    if (!student) return this.s.me(req.user.sub);
    await this.membership.changePlan(student.id, d.planId);
    return this.s.me(req.user.sub);
  }
}
