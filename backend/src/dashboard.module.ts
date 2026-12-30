import { Module, Controller, Get } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from './prisma.service';
import { Public, Roles } from './auth/auth.guard';

/** "Kiran Pillai" → "Kiran P." */
export function publicName(full: string) {
  const parts = (full || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'Player';
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

@Controller('dashboard')
class DashboardController {
  constructor(private p: PrismaService) {}

  /** Any logged-in user. */
  @Get('leaderboard')
  leaderboard() {
    return this.p.leaderboardMark.groupBy({
      by: ['studentId', 'category'], where: { student: { leftAt: null } }, _sum: { marks: true }, orderBy: { _sum: { marks: 'desc' } },
    });
  }

  /** Public: fixtures are shown on the website. */
  @Public()
  @Get('matches')
  async matches() {
    const rows = await this.p.match.findMany({ orderBy: { matchDate: 'asc' }, include: { goals: { orderBy: [{ sortOrder: 'asc' }] } } });
    const motmIds = rows.map((m) => m.motmStudentId).filter(Boolean);
    const motm = motmIds.length ? await this.p.student.findMany({ where: { id: { in: motmIds } }, select: { id: true, name: true } }) : [];
    const nameOf = Object.fromEntries(motm.map((s) => [s.id, s.name]));
    // Players are children: the public site only ever shows first name + last initial.
    return rows.map(({ goals, motmStudentId, posterUrl, ...m }) => ({
      ...m,
      goals: goals.map((g) => ({ name: publicName(g.name), minute: g.minute, penalty: g.penalty })),
      motm: motmStudentId && nameOf[motmStudentId] ? publicName(nameOf[motmStudentId]) : null,
    }));
  }

  /** Public: gallery photos are shown on the website. */
  @Public()
  @Get('gallery')
  async gallery() {
    const albums = await this.p.galleryAlbum.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: { items: { orderBy: { createdAt: 'asc' }, select: { id: true, title: true, imageUrl: true } } },
    });
    const loose = await this.p.galleryItem.findMany({ where: { albumId: null }, orderBy: { createdAt: 'asc' }, select: { id: true, title: true, imageUrl: true } });
    const list = albums
      .filter((a) => a.items.length)
      .map((a) => ({ id: a.id, title: a.title, description: a.description, items: a.items }));
    if (loose.length) list.push({ id: 'more', title: 'More photos', description: null, items: loose });
    return list;
  }

  /** Every student's fee records and contact details — Super Admin only. */
  @Roles(Role.SUPERADMIN)
  @Get('fees')
  fees() {
    return this.p.feePayment.findMany({ include: { student: true }, orderBy: { createdAt: 'desc' } });
  }
}

@Module({ controllers: [DashboardController] })
export class DashboardModule {}
