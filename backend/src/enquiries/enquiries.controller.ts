import { Body, Controller, Delete, Get, Ip, Param, Patch, Post, Query } from '@nestjs/common';
import {
  Equals, IsBoolean, IsDateString, IsEmail, IsIn, IsInt, IsOptional, IsString, Length, Matches, Max, MaxLength, Min, MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { Role } from '@prisma/client';
import { Public, Roles } from '../auth/auth.guard';
import { EnquiriesService } from './enquiries.service';

const trim = ({ value }) => (typeof value === 'string' ? value.trim() : value);
const lower = ({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() || undefined : value);
const PHONE = /^\+?[0-9\s()-]{8,18}$/;

export class EnquiryDto {
  @Transform(trim) @IsString() @Length(2, 80, { message: 'Enter the player’s name' }) playerName: string;
  @IsOptional() @IsInt() @Min(4, { message: 'Players must be at least 4 years old' }) @Max(90) age?: number;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(80) guardianName?: string;
  @Transform(trim) @Matches(PHONE, { message: 'Enter a valid phone number' }) phone: string;
  @Transform(lower) @IsOptional() @IsEmail({}, { message: 'Enter a valid email address' }) @MaxLength(120) email?: string;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(500) message?: string;
  @IsOptional() @IsString() @MaxLength(40) planId?: string;
  /** Hidden from people; bots fill it in. */
  @IsOptional() @IsString() @MaxLength(200) website?: string;
}

export class UpdateEnquiryDto {
  @IsOptional() @IsIn(['NEW', 'CONTACTED', 'TRIAL_BOOKED', 'CLOSED']) status?: 'NEW' | 'CONTACTED' | 'TRIAL_BOOKED' | 'CLOSED';
  @IsOptional() @IsDateString() trialAt?: string;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(500) adminNote?: string;
}

export class ApproveDto {
  @IsString() @Length(1, 40) planId: string;
  @IsOptional() @IsDateString() startsAt?: string;
}

class DetailsDto {
  @Transform(trim) @IsString() @Length(2, 80) playerName: string;
  @IsDateString({}, { message: 'Enter a date of birth' }) dateOfBirth: string;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(80) guardianName?: string;
  @Transform(trim) @Matches(PHONE, { message: 'Enter a valid phone number' }) phone: string;
  @Transform(lower) @IsEmail({}, { message: 'Enter a valid email address' }) @MaxLength(120) email: string;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(500) medicalNotes?: string;
  @Equals(true, { message: 'Consent to store these details is required' }) consent: boolean;
  @IsOptional() @IsBoolean() photoConsent?: boolean;
}

export class EnrolDto extends DetailsDto {
  @IsString() @MinLength(8, { message: 'Password must be at least 8 characters' }) @MaxLength(72) password: string;
}

export class ManualEnrolDto extends DetailsDto {
  @IsString() @Length(1, 40) planId: string;
  @IsOptional() @IsDateString() startsAt?: string;
}

@Controller()
export class EnquiriesController {
  constructor(private s: EnquiriesService) {}

  @Public() @Post('enquiries')
  submit(@Body() d: EnquiryDto, @Ip() ip: string) {
    return this.s.submit(d, ip);
  }

  @Public() @Get('enrol/:token')
  invite(@Param('token') token: string) {
    return this.s.invite(token);
  }

  @Public() @Post('enrol/:token')
  enrol(@Param('token') token: string, @Body() d: EnrolDto) {
    return this.s.enrolByLink(token, d);
  }
}

@Roles(Role.SUPERADMIN)
@Controller('admin/enquiries')
export class AdminEnquiriesController {
  constructor(private s: EnquiriesService) {}

  @Get()
  list(@Query('group') group = 'open') {
    return this.s.list(group);
  }

  /** Someone who phoned or walked in. */
  @Post()
  create(@Body() d: EnquiryDto) {
    return this.s.create(d);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() d: UpdateEnquiryDto) {
    return this.s.update(id, d);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.s.remove(id);
  }

  @Post(':id/approve')
  approve(@Param('id') id: string, @Body() d: ApproveDto) {
    return this.s.approve(id, d);
  }

  @Post(':id/enrol')
  enrol(@Param('id') id: string, @Body() d: ManualEnrolDto) {
    return this.s.enrolManually(id, d);
  }
}
