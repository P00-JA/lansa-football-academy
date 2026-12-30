import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AgeCategory, FeeStatus, Prisma, Student } from '@prisma/client';
import { PrismaService } from '../prisma.service';
import { ageOn, categoryFor, dobOrFail, phoneOrFail } from '../common/player';
import { membershipStatus } from '../coach/coach.service';
import type { UpdatePlayerDto } from './players.controller';

const ORDER = Object.values(AgeCategory);

/** The older squad this player's age now calls for, unless the admin has already decided to keep them where they are. */
function moveUpTo(s: Pick<Student, 'dateOfBirth' | 'ageCategory' | 'squadKeptFor'>): AgeCategory | null {
  if (!s.dateOfBirth) return null;
  const due = categoryFor(ageOn(s.dateOfBirth));
  return ORDER.indexOf(due) > ORDER.indexOf(s.ageCategory) && s.squadKeptFor !== due ? due : null;
}

/** Super Admin tools for players who are already enrolled. */
@Injectable()
export class PlayersService {
  constructor(private p: PrismaService) {}

  async list(left: boolean) {
    const rows = await this.p.student.findMany({
      where: { leftAt: left ? { not: null } : null },
      orderBy: { name: 'asc' },
      include: {
        user: { select: { id: true, email: true, phone: true } },
        registrations: { orderBy: { createdAt: 'desc' }, select: { plan: true, confirmed: true, startsAt: true, endsAt: true } },
        fees: { where: { status: FeeStatus.PENDING }, select: { amount: true } },
      },
    });
    return rows.map(({ registrations, fees, user, squadKeptFor, ...s }) => ({
      id: s.id, name: s.name, dateOfBirth: s.dateOfBirth, age: s.dateOfBirth ? ageOn(s.dateOfBirth) : null,
      ageCategory: s.ageCategory, moveUpTo: moveUpTo({ ...s, squadKeptFor }),
      guardianName: s.guardianName, phone: s.phone ?? user?.phone ?? null, medicalNotes: s.medicalNotes, photoConsent: s.photoConsent,
      leftAt: s.leftAt, user: user && { id: user.id, email: user.email, phoneLogin: !!user.phone },
      // The plan they're on (or were last on), not a renewal they've asked for but haven't paid for yet.
      registration: registrations.find((r) => r.confirmed && r.startsAt <= new Date() && r.endsAt > new Date()) ?? registrations.find((r) => r.confirmed) ?? registrations[0] ?? null,
      status: membershipStatus(registrations).status,
      renewal: registrations.length > 1 && !registrations[0].confirmed ? registrations[0].plan : null,
      unpaid: fees.reduce((a, f) => a + f.amount, 0),
    }));
  }

  async readyToMoveUp() {
    const rows = await this.p.student.findMany({ where: { leftAt: null }, select: { dateOfBirth: true, ageCategory: true, squadKeptFor: true } });
    return rows.filter(moveUpTo).length;
  }

  private async get(id: string) {
    const s = await this.p.student.findUnique({ where: { id }, include: { user: true } });
    if (!s) throw new NotFoundException('Player not found');
    return s;
  }

  async update(id: string, d: UpdatePlayerDto) {
    const s = await this.get(id);
    if (!d.dateOfBirth && s.dateOfBirth) throw new BadRequestException('Enter a date of birth');
    const dob = d.dateOfBirth ? dobOrFail(d.dateOfBirth).dob : null;
    const phone = phoneOrFail(d.phone);
    const phoneChanged = phone !== (s.phone ?? s.user?.phone);

    if (s.user && (await this.p.user.findFirst({ where: { email: d.email, id: { not: s.user.id } } }))) {
      throw new ConflictException('Another account already uses this email. Each player needs their own.');
    }
    // Brothers and sisters share a parent's number: only one account can log in with it.
    const phoneTaken = !!(await this.p.user.findFirst({ where: { phone, id: { not: s.user?.id ?? '' } } }));

    try {
      await this.p.$transaction(async (tx) => {
        await tx.student.update({
          where: { id },
          data: {
            name: d.name, dateOfBirth: dob, phone, ageCategory: d.ageCategory,
            guardianName: d.guardianName || null, guardianPhone: d.guardianName ? phone : null,
            medicalNotes: d.medicalNotes || null, photoConsent: d.photoConsent,
            ...(d.ageCategory !== s.ageCategory ? { squadKeptFor: null } : {}),
          },
        });
        if (s.user) {
          await tx.user.update({
            where: { id: s.user.id },
            data: { email: d.email, ...(s.user.name ? { name: d.name } : {}), ...(phoneChanged ? { phone: phoneTaken ? null : phone } : {}) },
          });
        }
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new ConflictException('Another account already uses this email or phone number.');
      throw e;
    }
    return { ok: true };
  }

  /** Move an older player to the squad for their age, or decide to keep them where they are. */
  async moveUp(id: string, move: boolean) {
    const s = await this.get(id);
    const to = moveUpTo(s);
    if (!to) throw new BadRequestException('This player is already in the right squad. Refresh the page.');
    await this.p.student.update({ where: { id }, data: move ? { ageCategory: to, squadKeptFor: null } : { squadKeptFor: to } });
    return { ageCategory: move ? to : s.ageCategory };
  }

  /** Keeps the player's history but closes their login and takes them off squad lists. */
  async leave(id: string, cancelFees: boolean) {
    const s = await this.get(id);
    if (s.leftAt) throw new BadRequestException('This player has already been marked as left.');
    await this.p.$transaction(async (tx) => {
      await tx.student.update({ where: { id }, data: { leftAt: new Date() } });
      if (s.userId) await tx.user.update({ where: { id: s.userId }, data: { active: false } });
      if (cancelFees) {
        await tx.feePayment.updateMany({ where: { studentId: id, status: FeeStatus.PENDING }, data: { status: FeeStatus.EXPIRED } });
        // Renewals that never started have nothing left to confirm.
        await tx.registration.deleteMany({ where: { studentId: id, confirmed: false, fees: { none: { status: FeeStatus.PAID } } } });
      }
    });
    return { ok: true };
  }

  async rejoin(id: string) {
    const s = await this.get(id);
    if (!s.leftAt) throw new BadRequestException('This player hasn’t left.');
    await this.p.$transaction(async (tx) => {
      await tx.student.update({ where: { id }, data: { leftAt: null } });
      if (s.userId) await tx.user.update({ where: { id: s.userId }, data: { active: true } });
    });
    return { ok: true };
  }
}
