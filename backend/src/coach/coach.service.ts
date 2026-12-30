import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AgeCategory, Role } from '@prisma/client';
import { PrismaService } from '../prisma.service';

export type AuthUser = { sub: string; email: string; role: Role };
export const ALL_CATEGORIES = Object.values(AgeCategory) as AgeCategory[];
export const isLead = (u: AuthUser) => u.role === Role.SUPERADMIN || u.role === Role.HEADCOACH;
const DAY = 24 * 60 * 60 * 1000;

/** "2026-11-12" → Date at 00:00 UTC (how @db.Date columns are stored). */
export function parseDay(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) throw new BadRequestException('Pick a valid date');
  const d = new Date(`${s}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) throw new BadRequestException('Pick a valid date');
  return d;
}

type Reg = { confirmed: boolean; startsAt: Date | null; endsAt: Date | null };
/** Where a player's membership stands at a moment in time. */
export function membershipStatus(regs: Reg[], at = new Date()) {
  const active = regs.find((r) => r.confirmed && r.startsAt && r.endsAt && r.startsAt <= at && r.endsAt > at);
  if (active) return { status: 'active' as const, endsAt: active.endsAt };
  const upcoming = regs.find((r) => r.confirmed && r.startsAt && r.startsAt > at);
  if (upcoming) return { status: 'upcoming' as const, endsAt: upcoming.endsAt };
  if (regs.some((r) => !r.confirmed)) return { status: 'pending' as const, endsAt: null };
  if (regs.some((r) => r.confirmed)) return { status: 'expired' as const, endsAt: null };
  return { status: 'none' as const, endsAt: null };
}

/** Active at any point during the given UTC day. */
function activeOnDay(regs: Reg[], day: Date) {
  const end = new Date(day.getTime() + DAY);
  return regs.some((r) => r.confirmed && r.startsAt && r.endsAt && r.startsAt < end && r.endsAt > day);
}

function age(dob: Date | null) {
  if (!dob) return null;
  const n = new Date();
  let a = n.getFullYear() - dob.getFullYear();
  if (n < new Date(n.getFullYear(), dob.getMonth(), dob.getDate())) a--;
  return a;
}

@Injectable()
export class CoachService {
  constructor(private p: PrismaService) {}

  // ---------- Who can see what ----------

  async categoriesFor(u: AuthUser): Promise<AgeCategory[]> {
    if (isLead(u)) return ALL_CATEGORIES;
    const c = await this.p.coach.findUnique({ where: { userId: u.sub } });
    return c?.categories ?? [];
  }

  async assertCategory(u: AuthUser, category: AgeCategory) {
    if (!ALL_CATEGORIES.includes(category)) throw new BadRequestException('Pick a squad');
    if (!(await this.categoriesFor(u)).includes(category)) {
      throw new ForbiddenException('That squad isn’t assigned to you. Ask the head coach or admin.');
    }
  }

  async studentInScope(u: AuthUser, studentId: string) {
    const s = await this.p.student.findUnique({ where: { id: studentId } });
    if (!s) throw new NotFoundException('Player not found');
    await this.assertCategory(u, s.ageCategory);
    return s;
  }

  /** Display names for the staff who wrote marks / reviews / attendance. */
  async authorNames(ids: string[]) {
    const unique = [...new Set(ids.filter(Boolean))];
    if (!unique.length) return {} as Record<string, string>;
    const users = await this.p.user.findMany({ where: { id: { in: unique } }, include: { coach: true } });
    return Object.fromEntries(users.map((x) => [x.id, x.name ?? x.coach?.name ?? x.email.split('@')[0]]));
  }

  async scope(u: AuthUser) {
    const categories = await this.categoriesFor(u);
    return { role: u.role, categories, canManageCoaches: isLead(u), seesAll: isLead(u) };
  }

  // ---------- Players ----------

  async players(u: AuthUser, category?: AgeCategory) {
    const allowed = await this.categoriesFor(u);
    const cats = category ? [category] : allowed;
    if (category) await this.assertCategory(u, category);
    if (!cats.length) return [];

    const since = new Date(Date.now() - 30 * DAY);
    const [students, marks, attendance] = await Promise.all([
      this.p.student.findMany({
        where: { ageCategory: { in: cats }, leftAt: null },
        include: {
          user: { select: { phone: true, email: true } },
          registrations: { select: { confirmed: true, startsAt: true, endsAt: true, plan: true } },
          reviews: { orderBy: { createdAt: 'desc' }, take: 1, select: { rating: true, createdAt: true } },
        },
        orderBy: { name: 'asc' },
      }),
      this.p.leaderboardMark.groupBy({ by: ['studentId', 'category'], where: { category: { in: cats } }, _sum: { marks: true } }),
      this.p.attendance.groupBy({ by: ['studentId', 'present'], where: { student: { ageCategory: { in: cats } }, date: { gte: since } }, _count: true }),
    ]);

    // Rank within each squad by total marks.
    const totals: Record<string, number> = {};
    for (const m of marks) totals[m.studentId] = (totals[m.studentId] || 0) + (m._sum.marks || 0);
    const rankOf: Record<string, number> = {};
    for (const c of cats) {
      students.filter((s) => s.ageCategory === c && totals[s.id])
        .sort((a, b) => totals[b.id] - totals[a.id])
        .forEach((s, i) => { rankOf[s.id] = i + 1; });
    }
    const att: Record<string, { present: number; total: number }> = {};
    for (const a of attendance) {
      const x = (att[a.studentId] ||= { present: 0, total: 0 });
      x.total += a._count;
      if (a.present) x.present += a._count;
    }

    return students
      .map((s) => {
        const m = membershipStatus(s.registrations);
        return {
          id: s.id, name: s.name, age: age(s.dateOfBirth), ageCategory: s.ageCategory,
          guardianName: s.guardianName, phone: s.user?.phone ?? s.phone,
          medicalNotes: s.medicalNotes, photoConsent: s.photoConsent,
          status: m.status, endsAt: m.endsAt,
          marks: totals[s.id] || 0, rank: rankOf[s.id] ?? null,
          rating: s.reviews[0]?.rating ?? null,
          attendance: att[s.id] ?? { present: 0, total: 0 },
        };
      })
      .filter((s) => s.status !== 'none');
  }

  async player(u: AuthUser, id: string) {
    await this.studentInScope(u, id);
    const s = await this.p.student.findUnique({
      where: { id },
      include: {
        user: { select: { phone: true, email: true } },
        registrations: { orderBy: { createdAt: 'desc' }, select: { plan: true, confirmed: true, startsAt: true, endsAt: true } },
        marks: { orderBy: { createdAt: 'desc' }, take: 50 },
        reviews: { orderBy: { createdAt: 'desc' }, take: 30 },
        attendance: { orderBy: { date: 'desc' }, take: 60 },
      },
    });
    const names = await this.authorNames([...s.marks.map((m) => m.coachId), ...s.reviews.map((r) => r.coachId)]);
    const matchIds = s.reviews.map((r) => r.matchId).filter(Boolean);
    const matches = matchIds.length ? await this.p.match.findMany({ where: { id: { in: matchIds } }, select: { id: true, title: true, opponent: true } }) : [];
    const matchName = Object.fromEntries(matches.map((m) => [m.id, `vs ${m.opponent}`]));
    const present = s.attendance.filter((a) => a.present).length;
    return {
      id: s.id, name: s.name, age: age(s.dateOfBirth), ageCategory: s.ageCategory,
      guardianName: s.guardianName, phone: s.user?.phone ?? s.phone, medicalNotes: s.medicalNotes, photoConsent: s.photoConsent,
      ...membershipStatus(s.registrations),
      plan: s.registrations[0]?.plan ?? null,
      // Marks count towards the squad they were earned in, so the total matches the current squad's leaderboard.
      marksTotal: s.marks.filter((m) => m.category === s.ageCategory).reduce((a, m) => a + m.marks, 0),
      marks: s.marks.map((m) => ({ id: m.id, marks: m.marks, note: m.note, by: names[m.coachId] ?? 'Coach', byMe: m.coachId === u.sub, createdAt: m.createdAt })),
      reviews: s.reviews.map((r) => ({
        id: r.id, rating: r.rating, comment: r.comment, match: r.matchId ? matchName[r.matchId] ?? null : null,
        by: names[r.coachId] ?? 'Coach', byMe: r.coachId === u.sub, createdAt: r.createdAt,
      })),
      attendance: { present, total: s.attendance.length, recent: s.attendance.slice(0, 14).map((a) => ({ date: a.date, present: a.present })) },
    };
  }

  // ---------- Attendance ----------

  async attendanceSheet(u: AuthUser, category: AgeCategory, dateStr: string) {
    await this.assertCategory(u, category);
    const day = parseDay(dateStr);
    const [students, records] = await Promise.all([
      this.p.student.findMany({
        where: { ageCategory: category },
        include: { registrations: { select: { confirmed: true, startsAt: true, endsAt: true } } },
        orderBy: { name: 'asc' },
      }),
      this.p.attendance.findMany({ where: { category, date: day } }),
    ]);
    const byStudent = Object.fromEntries(records.map((r) => [r.studentId, r.present]));
    const names = await this.authorNames(records.map((r) => r.markedById));
    const last = records.sort((a, b) => +b.updatedAt - +a.updatedAt)[0];
    return {
      date: dateStr, category,
      saved: records.length > 0,
      savedBy: last ? names[last.markedById] ?? null : null,
      savedAt: last?.updatedAt ?? null,
      players: students
        .map((s) => ({
          id: s.id, name: s.name,
          active: activeOnDay(s.registrations, day) && (!s.leftAt || +s.leftAt >= +day + DAY),
          status: s.leftAt ? 'none' : membershipStatus(s.registrations).status,
          present: s.id in byStudent ? byStudent[s.id] : null,
        }))
        .filter((s) => s.active || s.present !== null || s.status === 'pending' || s.status === 'upcoming'),
    };
  }

  async saveAttendance(u: AuthUser, category: AgeCategory, dateStr: string, records: { studentId: string; present: boolean }[]) {
    await this.assertCategory(u, category);
    const day = parseDay(dateStr);
    if (day.getTime() > Date.now() + DAY) throw new BadRequestException('You can’t mark attendance for a future date');
    const ids = records.map((r) => r.studentId);
    const valid = await this.p.student.findMany({ where: { id: { in: ids }, ageCategory: category }, select: { id: true } });
    if (valid.length !== new Set(ids).size) throw new BadRequestException('Some players aren’t in this squad. Refresh and try again.');
    await this.p.$transaction(records.map((r) => this.p.attendance.upsert({
      where: { studentId_date: { studentId: r.studentId, date: day } },
      create: { studentId: r.studentId, date: day, present: r.present, category, markedById: u.sub },
      update: { present: r.present, category, markedById: u.sub },
    })));
    return this.attendanceSheet(u, category, dateStr);
  }

  // ---------- Marks & reviews ----------

  async addMarks(u: AuthUser, studentId: string, marks: number, note?: string) {
    const s = await this.studentInScope(u, studentId);
    return this.p.leaderboardMark.create({ data: { studentId, marks, note: note || null, category: s.ageCategory, coachId: u.sub } });
  }

  async addReview(u: AuthUser, studentId: string, rating: number, comment?: string, matchId?: string) {
    await this.studentInScope(u, studentId);
    if (matchId && !(await this.p.match.findUnique({ where: { id: matchId } }))) throw new BadRequestException('That match no longer exists');
    return this.p.performanceReview.create({ data: { studentId, rating, comment: comment || null, matchId: matchId || null, coachId: u.sub } });
  }

  /** Authors can remove their own entry for a day (to fix mistakes); the head coach and admin can remove any. */
  async remove(u: AuthUser, kind: 'mark' | 'review', id: string) {
    const row = kind === 'mark'
      ? await this.p.leaderboardMark.findUnique({ where: { id } })
      : await this.p.performanceReview.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Already removed');
    await this.studentInScope(u, row.studentId);
    const fresh = Date.now() - +row.createdAt < DAY;
    if (!isLead(u) && !(row.coachId === u.sub && fresh)) {
      throw new ForbiddenException('You can only remove your own entries within 24 hours. Ask the head coach.');
    }
    if (kind === 'mark') await this.p.leaderboardMark.delete({ where: { id } });
    else await this.p.performanceReview.delete({ where: { id } });
    return { ok: true };
  }

  // ---------- Coaches & squads (head coach / admin) ----------

  async coaches() {
    const users = await this.p.user.findMany({
      where: { role: { in: [Role.COACH, Role.HEADCOACH] } },
      include: { coach: true },
      orderBy: [{ active: 'desc' }, { role: 'asc' }, { createdAt: 'asc' }],
    });
    return users.map((x) => ({
      id: x.id, name: x.name ?? x.coach?.name ?? x.email, email: x.email, phone: x.phone, role: x.role, active: x.active,
      categories: x.role === Role.HEADCOACH ? ALL_CATEGORIES : x.coach?.categories ?? [],
    }));
  }

  async setCategories(userId: string, categories: AgeCategory[]) {
    const x = await this.p.user.findUnique({ where: { id: userId }, include: { coach: true } });
    if (!x || (x.role !== Role.COACH && x.role !== Role.HEADCOACH)) throw new NotFoundException('Coach not found');
    const unique = [...new Set(categories)];
    await this.p.coach.upsert({
      where: { userId },
      create: { userId, name: x.name ?? x.email.split('@')[0], phone: x.phone, categories: unique },
      update: { categories: unique },
    });
    return { id: userId, categories: unique };
  }
}
