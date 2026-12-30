import { BadRequestException, ConflictException, HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Enquiry, EnquiryStatus, Prisma, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../prisma.service';
import { MembershipService } from '../membership/membership.service';
import { PlansService, planEnd } from '../plans/plans.module';
import { categoryFor, dobOrFail, phoneOrFail } from '../common/player';
import { tempPassword } from '../common/password';
import { MailService } from './mail.service';
import type { ApproveDto, EnquiryDto, EnrolDto, ManualEnrolDto, UpdateEnquiryDto } from './enquiries.controller';

const DAY = 24 * 60 * 60 * 1000;
const INVITE_DAYS = 14;
const MAX_PER_PHONE_PER_DAY = 5;
const MAX_PER_IP_PER_HOUR = 20;
const hits = new Map<string, number[]>();

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const GONE = 'This enrolment link has expired or has already been used. Please contact the academy for a new one.';

@Injectable()
export class EnquiriesService {
  constructor(
    private p: PrismaService,
    private plans: PlansService,
    private membership: MembershipService,
    private mail: MailService,
  ) {}

  // ---------- Public: enquiry ----------

  private limitIp(ip: string) {
    const since = Date.now() - 60 * 60 * 1000;
    if (hits.size > 5000) for (const [k, v] of hits) if (v[v.length - 1] < since) hits.delete(k);
    const recent = (hits.get(ip) || []).filter((t) => t > since);
    if (recent.length >= MAX_PER_IP_PER_HOUR) {
      throw new HttpException('Too many enquiries. Please call or WhatsApp the academy.', HttpStatus.TOO_MANY_REQUESTS);
    }
    hits.set(ip, [...recent, Date.now()]);
  }

  async submit(d: EnquiryDto, ip: string) {
    if (d.website) return { received: true }; // hidden field: only bots fill it in
    this.limitIp(ip);
    const phone = phoneOrFail(d.phone);
    const today = await this.p.enquiry.findMany({ where: { phone, createdAt: { gt: new Date(Date.now() - DAY) } } });
    // Pressing the button twice shouldn't create two call-backs.
    if (today.some((e) => e.playerName.toLowerCase() === d.playerName.toLowerCase())) return { received: true };
    if (today.length >= MAX_PER_PHONE_PER_DAY) {
      throw new HttpException('We already have your enquiries and will call you soon.', HttpStatus.TOO_MANY_REQUESTS);
    }
    const e = await this.create(d);
    void this.mail.notifyAcademy(
      `New trial enquiry: ${e.playerName}`,
      [
        `Player: ${e.playerName}${e.age != null ? ` (${e.age} yrs)` : ''}`,
        `Parent / guardian: ${e.guardianName || '-'}`,
        `Phone: ${e.phone}`,
        `WhatsApp: https://wa.me/${e.phone.replace(/\D/g, '')}`,
        `Email: ${e.email || '-'}`,
        `Interested in: ${e.interest || 'Free trial'}`,
        `Message: ${e.message || '-'}`,
        '',
        'Open Admin > Enquiries on the website to follow up.',
      ].join('\n'),
      e.email,
    );
    return { received: true };
  }

  async create(d: EnquiryDto) {
    const plan = d.planId ? await this.p.plan.findUnique({ where: { id: d.planId } }) : null;
    return this.p.enquiry.create({
      data: {
        playerName: d.playerName, age: d.age ?? null, guardianName: d.guardianName || null, phone: phoneOrFail(d.phone),
        email: d.email || null, message: d.message || null, interest: plan?.name ?? null,
      },
    });
  }

  // ---------- Admin ----------

  private shape({ inviteHash, ...e }: Enquiry) {
    return { ...e, linkActive: !!inviteHash && e.inviteExpiresAt > new Date() };
  }

  private async open(id: string) {
    const e = await this.p.enquiry.findUnique({ where: { id } });
    if (!e) throw new NotFoundException('Enquiry not found');
    if (e.status === EnquiryStatus.ENROLLED) throw new BadRequestException('This player is already enrolled.');
    return e;
  }

  async list(group: string) {
    const where: Prisma.EnquiryWhereInput =
      group === 'enrolled' ? { status: 'ENROLLED' }
        : group === 'closed' ? { status: 'CLOSED' }
          : { status: { in: ['NEW', 'CONTACTED', 'TRIAL_BOOKED', 'APPROVED'] } };
    const rows = await this.p.enquiry.findMany({ where, orderBy: { createdAt: group === 'open' ? 'asc' : 'desc' }, take: 300 });
    return rows.map((e) => this.shape(e));
  }

  async update(id: string, d: UpdateEnquiryDto) {
    await this.open(id);
    const e = await this.p.enquiry.update({
      where: { id },
      data: {
        status: d.status,
        adminNote: d.adminNote === undefined ? undefined : d.adminNote || null,
        trialAt: d.trialAt ? new Date(d.trialAt) : undefined,
        // Moving an approved player back (or closing them) also cancels their link.
        ...(d.status ? { inviteHash: null, inviteExpiresAt: null } : {}),
      },
    });
    return this.shape(e);
  }

  /** Permanently deletes a closed enquiry. Enrolled players' enquiries go when the player is deleted. */
  async remove(id: string) {
    const { count } = await this.p.enquiry.deleteMany({ where: { id, status: EnquiryStatus.CLOSED } });
    if (!count) throw new BadRequestException('Only closed enquiries can be deleted. Close it first.');
    return { ok: true };
  }

  /** Selects the player and returns a one-time enrolment token. Approving again replaces the old link. */
  async approve(id: string, d: ApproveDto) {
    await this.open(id);
    const plan = await this.memberPlan(d.planId);
    const token = randomBytes(24).toString('base64url');
    const e = await this.p.enquiry.update({
      where: { id },
      data: {
        status: EnquiryStatus.APPROVED, planId: plan.id, startsAt: d.startsAt ? new Date(d.startsAt) : null,
        inviteHash: hashToken(token), inviteExpiresAt: new Date(Date.now() + INVITE_DAYS * DAY),
      },
    });
    return { token, expiresAt: e.inviteExpiresAt, enquiry: this.shape(e) };
  }

  /** The admin fills in the details; the family gets a temporary password. */
  async enrolManually(id: string, d: ManualEnrolDto) {
    const e = await this.open(id);
    const password = tempPassword();
    const user = await this.enrol(e, d, password, d.planId, d.startsAt ? new Date(d.startsAt) : null, { id: e.id, status: { not: 'ENROLLED' } });
    return { email: user.email, temporaryPassword: password };
  }

  // ---------- Public: enrolment link ----------

  private async byToken(token: string) {
    const e = await this.p.enquiry.findUnique({ where: { inviteHash: hashToken(token) } });
    if (!e || e.status !== EnquiryStatus.APPROVED || e.inviteExpiresAt <= new Date()) throw new NotFoundException(GONE);
    return e;
  }

  async invite(token: string) {
    const e = await this.byToken(token);
    const plan = await this.memberPlan(e.planId);
    return {
      playerName: e.playerName, guardianName: e.guardianName, phone: e.phone, email: e.email,
      plan: { name: plan.name, price: plan.price, durationValue: plan.durationValue, durationUnit: plan.durationUnit },
    };
  }

  async enrolByLink(token: string, d: EnrolDto) {
    const e = await this.byToken(token);
    await this.enrol(e, d, d.password, e.planId, e.startsAt, { id: e.id, status: 'APPROVED', inviteHash: hashToken(token) });
    return { enrolled: true };
  }

  // ---------- Shared ----------

  private async memberPlan(planId: string) {
    const plan = await this.plans.getActive(planId);
    if (plan.isTrial) throw new BadRequestException('Choose a membership plan. Trials don’t need an enrolment.');
    return plan;
  }

  /** Creates the login, player and confirmed membership together. `claim` stops one enquiry being enrolled twice. */
  private async enrol(
    e: Enquiry, d: Omit<EnrolDto, 'password'>, password: string, planId: string, startsAt: Date | null, claim: Prisma.EnquiryWhereInput,
  ) {
    const { dob, age } = dobOrFail(d.dateOfBirth);
    const phone = phoneOrFail(d.phone);
    const plan = await this.memberPlan(planId);
    if (await this.p.user.findUnique({ where: { email: d.email } })) {
      throw new ConflictException('An account with this email already exists. Each player needs their own email.');
    }
    // Brothers and sisters share a parent's number: only the first account can log in with it.
    const phoneTaken = !!(await this.p.user.findUnique({ where: { phone } }));
    const passwordHash = await bcrypt.hash(password, 12);
    const now = new Date();
    const start = startsAt && startsAt > now ? startsAt : now;

    try {
      return await this.p.$transaction(async (tx) => {
        const claimed = await tx.enquiry.updateMany({
          where: claim, data: { status: EnquiryStatus.ENROLLED, inviteHash: null, inviteExpiresAt: null, planId: plan.id },
        });
        if (claimed.count !== 1) throw new ConflictException(GONE);

        const user = await tx.user.create({
          data: { email: d.email, phone: phoneTaken ? null : phone, passwordHash, role: Role.STUDENT_PARENT },
        });
        const student = await tx.student.create({
          data: {
            userId: user.id, name: d.playerName, dateOfBirth: dob, ageCategory: categoryFor(age), phone,
            guardianName: d.guardianName || null, guardianPhone: d.guardianName ? phone : null,
            medicalNotes: d.medicalNotes || null, consentAt: now, photoConsent: !!d.photoConsent,
          },
        });
        const reg = await this.membership.createRegistration(tx, student.id, plan.id);
        await tx.registration.update({
          where: { id: reg.id }, data: { confirmed: true, confirmedAt: now, startsAt: start, endsAt: planEnd(start, plan) },
        });
        await tx.enquiry.update({ where: { id: e.id }, data: { studentId: student.id } });
        return user;
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException('An account with these details already exists.');
      }
      throw err;
    }
  }
}
