import {
  BadRequestException, ConflictException, HttpException, HttpStatus, Injectable, UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AgeCategory, FeeStatus, OtpPurpose, Role, User } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createHmac, randomInt, timingSafeEqual } from 'crypto';
import { PrismaService } from '../prisma.service';
import { MembershipService, whatsappLink } from '../membership/membership.service';
import { SmsService } from '../sms/sms.service';
import { PaymentsService } from '../payments/payments.service';
import { normalizePhone } from '../common/phone';
import type { RegisterDto } from './auth.controller';

// Simple in-memory brake on password guessing: 8 failed attempts per IP+email per 15 minutes.
const MAX_FAILS = 8;
const WINDOW_MS = 15 * 60 * 1000;
const fails = new Map<string, { count: number; since: number }>();

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_RESEND_MS = 30 * 1000;
const OTP_MAX_PER_HOUR = 5;
const OTP_MAX_ATTEMPTS = 5;

function ageOn(dob: Date, today = new Date()) {
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
  return age;
}

function categoryFor(age: number): AgeCategory {
  if (age <= 9) return AgeCategory.AGE_4_9;
  if (age <= 15) return AgeCategory.AGE_10_15;
  if (age <= 18) return AgeCategory.AGE_16_18;
  return AgeCategory.AGE_19_PLUS;
}

function phoneOrFail(raw: string) {
  const phone = normalizePhone(raw);
  if (!phone) throw new BadRequestException('Enter a valid phone number');
  return phone;
}

@Injectable()
export class AuthService {
  constructor(
    private p: PrismaService,
    private jwt: JwtService,
    private membership: MembershipService,
    private sms: SmsService,
    private payments: PaymentsService,
  ) {}

  private session(u: Pick<User, 'id' | 'email' | 'role' | 'name'>) {
    return {
      accessToken: this.jwt.sign({ sub: u.id, email: u.email, role: u.role }),
      user: { id: u.id, email: u.email, role: u.role, name: u.name },
    };
  }

  // ---------- Email + password ----------

  async login(email: string, password: string, ip: string) {
    const key = `${ip}|${email}`;
    const f = fails.get(key);
    if (f && Date.now() - f.since < WINDOW_MS && f.count >= MAX_FAILS) {
      throw new HttpException('TOO_MANY_ATTEMPTS', HttpStatus.TOO_MANY_REQUESTS);
    }

    const u = await this.p.user.findUnique({ where: { email }, include: { student: true } });
    if (!u || !u.active || !(await bcrypt.compare(password, u.passwordHash))) {
      const fresh = !f || Date.now() - f.since >= WINDOW_MS;
      fails.set(key, fresh ? { count: 1, since: Date.now() } : { count: f.count + 1, since: f.since });
      throw new UnauthorizedException('INVALID_CREDENTIALS');
    }
    fails.delete(key);
    return this.session({ ...u, name: u.name ?? u.student?.name ?? null });
  }

  async register(d: RegisterDto) {
    const dob = new Date(d.dateOfBirth);
    const age = ageOn(dob);
    if (Number.isNaN(age) || age > 90 || dob > new Date()) throw new BadRequestException('Enter a valid date of birth');
    if (age < 4) throw new BadRequestException('Players must be at least 4 years old');

    const phone = phoneOrFail(d.phone);
    if (await this.p.user.findUnique({ where: { email: d.email } })) {
      throw new ConflictException('An account with this email already exists. Please log in instead.');
    }
    if (await this.p.user.findUnique({ where: { phone } })) {
      throw new ConflictException('This phone number is already registered. Please log in instead.');
    }

    const passwordHash = await bcrypt.hash(d.password, 12);
    const user = await this.p.$transaction(async (tx) => {
      const user = await tx.user.create({ data: { email: d.email, phone, passwordHash, role: Role.STUDENT_PARENT } });
      const student = await tx.student.create({
        data: {
          userId: user.id,
          name: d.playerName,
          dateOfBirth: dob,
          ageCategory: categoryFor(age),
          phone,
          guardianName: d.guardianName || null,
          guardianPhone: d.guardianName ? phone : null,
          medicalNotes: d.medicalNotes || null,
          consentAt: new Date(),
          photoConsent: !!d.photoConsent,
        },
      });
      await this.membership.createRegistration(tx, student.id, d.planId);
      return user;
    });

    return this.session({ ...user, name: d.playerName });
  }

  // ---------- Phone + one-time code ----------

  private hashCode(phone: string, code: string) {
    return createHmac('sha256', process.env.JWT_SECRET).update(`${phone}|${code}`).digest('hex');
  }

  /**
   * Always answers the same way whether or not the number is registered,
   * so the form can't be used to find out who is a member.
   */
  async requestOtp(rawPhone: string, purpose: OtpPurpose) {
    const phone = phoneOrFail(rawPhone);
    const recent = await this.p.otp.findMany({
      where: { phone, purpose, createdAt: { gt: new Date(Date.now() - 60 * 60 * 1000) } },
      orderBy: { createdAt: 'desc' },
    });
    if (recent[0] && Date.now() - recent[0].createdAt.getTime() < OTP_RESEND_MS) {
      throw new HttpException('Please wait 30 seconds before asking for another code.', HttpStatus.TOO_MANY_REQUESTS);
    }
    if (recent.length >= OTP_MAX_PER_HOUR) {
      throw new HttpException('Too many codes requested. Please try again in an hour.', HttpStatus.TOO_MANY_REQUESTS);
    }

    const user = await this.p.user.findUnique({ where: { phone } });
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    // A row is stored even for unknown numbers so the resend limits apply equally.
    await this.p.otp.create({
      data: { phone, purpose, codeHash: this.hashCode(phone, code), expiresAt: new Date(Date.now() + OTP_TTL_MS) },
    });
    if (user?.active) await this.sms.sendOtp(phone, code);
    return { sent: true, resendInSeconds: OTP_RESEND_MS / 1000 };
  }

  private async consumeOtp(rawPhone: string, code: string, purpose: OtpPurpose) {
    const phone = phoneOrFail(rawPhone);
    const otp = await this.p.otp.findFirst({
      where: { phone, purpose, consumedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    if (!otp || otp.attempts >= OTP_MAX_ATTEMPTS) throw new BadRequestException('This code has expired. Please ask for a new one.');

    const ok = timingSafeEqual(Buffer.from(otp.codeHash), Buffer.from(this.hashCode(phone, code)));
    if (!ok) {
      await this.p.otp.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
      throw new UnauthorizedException('That code is incorrect. Please check and try again.');
    }
    await this.p.otp.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });

    const user = await this.p.user.findUnique({ where: { phone }, include: { student: true } });
    if (!user || !user.active) throw new UnauthorizedException('That code is incorrect. Please check and try again.');
    return user;
  }

  async loginWithOtp(phone: string, code: string) {
    const u = await this.consumeOtp(phone, code, OtpPurpose.LOGIN);
    return this.session({ ...u, name: u.name ?? u.student?.name ?? null });
  }

  async resetPassword(phone: string, code: string, password: string) {
    const u = await this.consumeOtp(phone, code, OtpPurpose.RESET_PASSWORD);
    await this.p.user.update({ where: { id: u.id }, data: { passwordHash: await bcrypt.hash(password, 12) } });
    return this.session({ ...u, name: u.name ?? u.student?.name ?? null });
  }

  // ---------- Profile ----------

  async me(userId: string) {
    const u = await this.p.user.findUnique({
      where: { id: userId },
      include: {
        coach: true,
        student: {
          include: {
            reviews: { orderBy: { createdAt: 'desc' }, take: 3 },
            registrations: { orderBy: { createdAt: 'desc' }, include: { fees: { orderBy: { createdAt: 'desc' } } } },
          },
        },
      },
    });
    if (!u) throw new UnauthorizedException('SESSION_EXPIRED');

    const base = {
      id: u.id, email: u.email, phone: u.phone, role: u.role,
      name: u.name ?? u.coach?.name ?? u.student?.name ?? null,
      onlinePayments: this.payments.enabled,
    };
    const s = u.student;
    if (!s) return base;

    const now = new Date();
    const regs = s.registrations;
    const latest = regs[0];
    const current = regs.find((r) => r.confirmed && r.startsAt && r.startsAt <= now && r.endsAt && r.endsAt > now);
    const fee = latest?.fees[0];

    const board = await this.p.leaderboardMark.groupBy({
      by: ['studentId'], where: { category: s.ageCategory }, _sum: { marks: true }, orderBy: { _sum: { marks: 'desc' } },
    });
    const idx = board.findIndex((b) => b.studentId === s.id);
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const att = await this.p.attendance.groupBy({ by: ['present'], where: { studentId: s.id, date: { gte: since } }, _count: true });
    const authors = await this.p.user.findMany({ where: { id: { in: s.reviews.map((r) => r.coachId) } }, include: { coach: true } });
    const authorName = Object.fromEntries(authors.map((a) => [a.id, a.name ?? a.coach?.name ?? 'Coach']));
    const anyConfirmed = regs.some((r) => r.confirmed);

    return {
      ...base,
      player: { name: s.name, ageCategory: s.ageCategory, photoConsent: s.photoConsent },
      registration: latest && {
        id: latest.id, planId: latest.planId, plan: latest.plan, amount: latest.amount, paymentMode: latest.paymentMode,
        confirmed: latest.confirmed, startsAt: latest.startsAt, endsAt: latest.endsAt,
      },
      membership: current ? { plan: current.plan, startsAt: current.startsAt, endsAt: current.endsAt } : null,
      fee: fee && { id: fee.id, plan: fee.plan, amount: fee.amount, status: fee.status, paidAt: fee.paidAt, method: fee.method },
      everOnPaidPlan: regs.some((r) => r.amount > 0),
      whatsappLink: anyConfirmed ? whatsappLink(s.ageCategory) : null,
      rank: idx >= 0 ? idx + 1 : null,
      rating: s.reviews[0]?.rating ?? null,
      marksTotal: board[idx]?._sum.marks ?? 0,
      reviews: s.reviews.map((r) => ({ id: r.id, rating: r.rating, comment: r.comment, by: authorName[r.coachId] ?? 'Coach', createdAt: r.createdAt })),
      attendance: {
        present: att.find((a) => a.present)?._count ?? 0,
        total: att.reduce((n, a) => n + a._count, 0),
      },
      pendingFeeTotal: regs.flatMap((r) => r.fees).filter((f) => f.status === FeeStatus.PENDING).reduce((a, f) => a + f.amount, 0),
    };
  }
}
