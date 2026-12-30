import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { IsBoolean, IsDateString, IsEmail, IsEnum, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { AgeCategory, Role } from '@prisma/client';
import { Roles } from '../auth/auth.guard';
import { PlayersService } from './players.service';

const trim = ({ value }) => (typeof value === 'string' ? value.trim() : value);

export class UpdatePlayerDto {
  @Transform(trim) @IsString() @Length(2, 80, { message: 'Enter the player’s full name' }) name: string;
  @IsOptional() @IsDateString({}, { message: 'Enter a valid date of birth' }) dateOfBirth?: string;
  @IsEnum(AgeCategory, { message: 'Pick a squad' }) ageCategory: AgeCategory;
  @Transform(trim) @IsString() @MaxLength(80) guardianName: string;
  @Transform(trim) @Matches(/^\+?[0-9\s()-]{8,18}$/, { message: 'Enter a valid phone number' }) phone: string;
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'Enter a valid email address' }) @MaxLength(120) email: string;
  @Transform(trim) @IsString() @MaxLength(500) medicalNotes: string;
  @IsBoolean() photoConsent: boolean;
}
class MoveUpDto { @IsBoolean() move: boolean }
class LeaveDto { @IsBoolean() cancelFees: boolean }
class EraseDto { @Transform(trim) @IsString() @MaxLength(80) name: string }

@Roles(Role.SUPERADMIN)
@Controller('admin/players')
export class PlayersController {
  constructor(private s: PlayersService) {}

  @Get()
  list(@Query('left') left?: string) {
    return this.s.list(left === '1');
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() d: UpdatePlayerDto) {
    return this.s.update(id, d);
  }

  @Post(':id/move-up')
  moveUp(@Param('id') id: string, @Body() d: MoveUpDto) {
    return this.s.moveUp(id, d.move);
  }

  @Post(':id/leave')
  leave(@Param('id') id: string, @Body() d: LeaveDto) {
    return this.s.leave(id, d.cancelFees);
  }

  /** Permanent. The admin types the player's name to confirm. */
  @Post(':id/erase')
  erase(@Param('id') id: string, @Body() d: EraseDto) {
    return this.s.erase(id, d.name);
  }

  @Post(':id/rejoin')
  rejoin(@Param('id') id: string) {
    return this.s.rejoin(id);
  }
}
