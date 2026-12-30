import {
  BadRequestException, Body, ConflictException, Controller, Get, NotFoundException, Param, Patch, Post, Query, Req,
} from '@nestjs/common';
import { FeeStatus, PaymentMethod, Prisma, Role } from '@prisma/client';
import { IsBoolean, IsDateString, IsEmail, IsEnum, IsIn, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma.service';
import { Roles } from '../auth/auth.guard';
import { MembershipService } from '../membership/membership.service';
import { normalizePhone } from '../common/phone';

const trim = ({ value }) => (typeof value === 'string' ? value.trim() : value);
const lower = ({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);
const STAFF_ROLES = [Role.SUPERADMIN, Role.HEADCOACH, Role.COACH];
const OFFLINE_METHODS = [PaymentMethod.CASH, PaymentMethod.UPI, PaymentMethod.CARD, PaymentMethod.BANK, PaymentMethod.OTHER];

class ConfirmDto {
  /** First day of the membership. Defaults to today (or the end of the player's current membership). */
  @IsOptional() @IsDateString() startsAt?: string;
  /** Record the fee as paid at the same time. */
  @IsOptional() @IsBoolean() paid?: boolean;
  @IsOptional() @IsIn(OFFLINE_METHODS) method?: PaymentMethod;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(80) reference?: string;
}

class MarkPaidDto {
  @IsIn(OFFLINE_METHODS) method: PaymentMethod;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(80) reference?: string;
}

class StaffDto {
  @Transform(trim) @IsString() @Length(2, 80) name: string;
  @Transform(lower) @IsEmail({}, { message: 'Enter a valid email address' }) email: string;
  @Transform(trim) @IsOptional() @Matches(/^\+?[0-9\s()-]{8,18}$/, { message: 'Enter a valid phone number' }) phone?: string;
  @IsIn(STAFF_ROLES) role: Role;
}

class StaffUpdateDto {
  @Transform(trim) @IsOptional() @IsString() @Length(2, 80) name?: string;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(20) phone?: string;
  @IsOptional() @IsIn(STAFF_ROLES) role?: Role;
  @IsOptional() @IsBoolean() active?: boolean;
}

/** A readable temporary password, e.g. "lansa-7k2m-q9xd". The staff member should change it after logging in. */
function tempPassword() {
  const s = randomBytes(6).toString('base64url').toLowerCase().replace(/[^a-z0-9]/g, 'x');
  return `lansa-${s.slice(0, 4)}-${s.slice(4, 8)}`;
}

@Roles(Role.SUPERADMIN)
@Controller('admin')
export class AdminController {
  constructor(private p: PrismaService, private membership: MembershipService) {}

  // ---------- Overview ----------

  @Get('summary')
  async summary() {
    const [pending, pendingFees, activeMembers] = await Promise.all([
      this.p.registration.count({ where: { confirmed: false } }),
      this.p.feePayment.aggregate({ where: { status: FeeStatus.PENDING }, _sum: { amount: true }, _count: true }),
      this.p.registration.count({ where: { confirmed: true, endsAt: { gt: new Date() } } }),
    ]);
    return {
      pendingRegistrations: pending,
      pendingFees: { count: pendingFees._count, amount: pendingFees._sum.amount ?? 0 },
      activeMembers,
    };
  }

  // ---------- Registrations inbox ----------

  @Get('registrations')
  registrations(@Query('status') status = 'pending') {
    const where: Prisma.RegistrationWhereInput =
      status === 'pending' ? { confirmed: false } : status === 'confirmed' ? { confirmed: true } : {};
    return this.p.registration.findMany({
      where,
      orderBy: { createdAt: status === 'pending' ? 'asc' : 'desc' },
      take: 200,
      include: {
        fees: { select: { id: true, amount: true, status: true, method: true, paidAt: true } },
        student: {
          select: {
            id: true, name: true, ageCategory: true, dateOfBirth: true, phone: true, guardianName: true,
            medicalNotes: true, photoConsent: true, user: { select: { email: true } },
          },
        },
      },
    });
  }

  @Post('registrations/:id/confirm')
  async confirm(@Param('id') id: string, @Body() d: ConfirmDto) {
    if (d.paid && !d.method) throw new BadRequestException('Choose how the fee was paid.');
    await this.membership.activate(id, {
      startsAt: d.startsAt ? new Date(d.startsAt) : undefined,
      payment: d.paid ? { method: d.method, reference: d.reference } : undefined,
    });
    return this.p.registration.findUnique({ where: { id }, include: { fees: true } });
  }

  // ---------- Fees ----------

  @Get('fees')
  fees(@Query('status') status?: string) {
    const where = status && status in FeeStatus ? { status: status as FeeStatus } : {};
    return this.p.feePayment.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 300,
      include: { student: { select: { name: true, phone: true, ageCategory: true } } },
    });
  }

  @Post('fees/:id/mark-paid')
  async markPaid(@Param('id') id: string, @Body() d: MarkPaidDto) {
    const fee = await this.p.feePayment.findUnique({ where: { id } });
    if (!fee) throw new NotFoundException('Fee not found');
    if (fee.status === FeeStatus.PAID) throw new BadRequestException('This fee is already marked as paid.');
    await this.p.feePayment.update({
      where: { id }, data: { status: FeeStatus.PAID, paidAt: new Date(), method: d.method, providerRef: d.reference || null },
    });
    // Paying is the strongest signal the player is in — confirm the registration if it isn't yet.
    if (fee.registrationId) await this.membership.activate(fee.registrationId);
    return this.p.feePayment.findUnique({ where: { id } });
  }

  // ---------- Staff accounts ----------

  @Get('staff')
  staff() {
    return this.p.user.findMany({
      where: { role: { in: STAFF_ROLES } },
      orderBy: [{ active: 'desc' }, { role: 'asc' }, { createdAt: 'asc' }],
      select: { id: true, name: true, email: true, phone: true, role: true, active: true, createdAt: true, coach: { select: { categories: true } } },
    });
  }

  /** Creates the account and returns a temporary password — shown to the admin once, never stored in plain text. */
  @Post('staff')
  async createStaff(@Body() d: StaffDto) {
    const phone = d.phone ? normalizePhone(d.phone) : null;
    if (d.phone && !phone) throw new BadRequestException('Enter a valid phone number');
    if (await this.p.user.findUnique({ where: { email: d.email } })) throw new ConflictException('An account with this email already exists.');
    if (phone && (await this.p.user.findUnique({ where: { phone } }))) throw new ConflictException('An account with this phone number already exists.');

    const password = tempPassword();
    const user = await this.p.user.create({
      data: {
        name: d.name, email: d.email, phone, role: d.role, passwordHash: await bcrypt.hash(password, 12),
        ...(d.role !== Role.SUPERADMIN ? { coach: { create: { name: d.name, phone } } } : {}),
      },
      select: { id: true, name: true, email: true, phone: true, role: true, active: true },
    });
    return { user, temporaryPassword: password };
  }

  @Patch('staff/:id')
  async updateStaff(@Req() req, @Param('id') id: string, @Body() d: StaffUpdateDto) {
    const target = await this.p.user.findFirst({ where: { id, role: { in: STAFF_ROLES } } });
    if (!target) throw new NotFoundException('Staff member not found');
    if (id === req.user.sub && (d.active === false || (d.role && d.role !== Role.SUPERADMIN))) {
      throw new BadRequestException('You can’t deactivate yourself or remove your own admin access.');
    }

    let phone: string | null | undefined;
    if (d.phone !== undefined) {
      phone = d.phone ? normalizePhone(d.phone) : null;
      if (d.phone && !phone) throw new BadRequestException('Enter a valid phone number');
      if (phone && (await this.p.user.findFirst({ where: { phone, id: { not: id } } }))) {
        throw new ConflictException('An account with this phone number already exists.');
      }
    }

    const user = await this.p.user.update({
      where: { id },
      data: { name: d.name, phone, role: d.role, active: d.active },
      select: { id: true, name: true, email: true, phone: true, role: true, active: true },
    });
    if (user.role !== Role.SUPERADMIN) {
      await this.p.coach.upsert({
        where: { userId: id }, update: { name: user.name ?? undefined, phone: user.phone },
        create: { userId: id, name: user.name ?? user.email, phone: user.phone },
      });
    }
    return user;
  }

  @Post('staff/:id/reset-password')
  async resetStaffPassword(@Param('id') id: string) {
    const target = await this.p.user.findFirst({ where: { id, role: { in: STAFF_ROLES } } });
    if (!target) throw new NotFoundException('Staff member not found');
    const password = tempPassword();
    await this.p.user.update({ where: { id }, data: { passwordHash: await bcrypt.hash(password, 12) } });
    return { temporaryPassword: password };
  }
}
