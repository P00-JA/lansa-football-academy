import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma.service';
import type { AdminProfileDto, OwnProfileDto } from './coach-profiles.controller';

const STAFF: Role[] = [Role.SUPERADMIN, Role.HEADCOACH, Role.COACH];
const USER = { select: { role: true, email: true, active: true } } as const;
/** On the website: switched on by the admin, and not a deactivated staff member. */
const PUBLIC: Prisma.CoachProfileWhereInput = { visible: true, OR: [{ userId: null }, { user: { active: true, role: { in: STAFF } } }] };

const defaultTitle = (role?: Role) => (role === Role.HEADCOACH ? 'Head Coach' : 'Coach');

/** The coaches shown on the public Coaches page. */
@Injectable()
export class CoachProfilesService {
  constructor(private p: PrismaService) {}

  async publicList() {
    const rows = await this.p.coachProfile.findMany({
      where: PUBLIC,
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      select: { id: true, name: true, title: true, bio: true, photoAt: true, user: { select: { role: true } } },
    });
    return rows.map(({ user, title, photoAt, ...c }) => ({
      ...c, title: title || defaultTitle(user?.role), photo: photoAt ? `/coaches/${c.id}/photo?v=${photoAt.getTime()}` : null,
    }));
  }

  async photo(id: string) {
    const c = await this.p.coachProfile.findFirst({ where: { id, ...PUBLIC }, select: { photo: true } });
    const m = /^data:(image\/(?:png|jpeg));base64,(.+)$/.exec(c?.photo || '');
    if (!m) throw new NotFoundException('Photo not found');
    return { type: m[1], data: Buffer.from(m[2], 'base64') };
  }

  // ---------- A coach's own profile ----------

  async own(userId: string) {
    const [c, u] = await Promise.all([
      this.p.coachProfile.findUnique({ where: { userId } }),
      this.p.user.findUnique({ where: { id: userId }, select: { name: true, role: true } }),
    ]);
    return {
      exists: !!c, name: c?.name ?? u.name ?? '', title: c?.title || defaultTitle(u.role), bio: c?.bio ?? '', photo: c?.photo ?? '', visible: c?.visible ?? true,
    };
  }

  async saveOwn(userId: string, d: OwnProfileDto) {
    const data = { name: d.name, bio: d.bio, ...(await this.photoData({ userId }, d.photo)) };
    await this.p.coachProfile.upsert({ where: { userId }, update: data, create: { userId, ...data } });
    return this.own(userId);
  }

  // ---------- Super Admin ----------

  async adminList() {
    const [profiles, staff] = await Promise.all([
      this.p.coachProfile.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }], include: { user: USER } }),
      this.p.user.findMany({
        where: { role: { in: STAFF }, active: true, coachProfile: null }, orderBy: { createdAt: 'asc' }, select: { id: true, name: true, email: true },
      }),
    ]);
    return { profiles: profiles.map((c) => ({ ...c, defaultTitle: defaultTitle(c.user?.role) })), unlinkedStaff: staff };
  }

  async create(d: AdminProfileDto) {
    return this.write(async () => this.p.coachProfile.create({ data: await this.adminData(d) }));
  }

  async update(id: string, d: AdminProfileDto) {
    return this.write(async () => this.p.coachProfile.update({ where: { id }, data: await this.adminData(d, id) }));
  }

  async remove(id: string) {
    const { count } = await this.p.coachProfile.deleteMany({ where: { id } });
    if (!count) throw new NotFoundException('Coach profile not found');
    return { ok: true };
  }

  private async adminData(d: AdminProfileDto, id?: string) {
    if (d.userId && !(await this.p.user.findFirst({ where: { id: d.userId, role: { in: STAFF } } }))) {
      throw new BadRequestException('Choose a staff account for this coach.');
    }
    return {
      name: d.name, title: d.title || null, bio: d.bio, visible: d.visible, sortOrder: d.sortOrder, userId: d.userId || null,
      ...(await this.photoData(id ? { id } : null, d.photo)),
    };
  }

  /** photoAt changes only with the picture, so browsers can keep their copy until then. */
  private async photoData(where: Prisma.CoachProfileWhereUniqueInput | null, photo: string) {
    const old = where && (await this.p.coachProfile.findUnique({ where, select: { photo: true } }));
    if ((old?.photo ?? '') === photo) return {};
    return { photo: photo || null, photoAt: photo ? new Date() : null };
  }

  private async write(fn: () => Promise<{ id: string }>) {
    try {
      return { id: (await fn()).id };
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError) {
        if (e.code === 'P2002') throw new ConflictException('That login already has a coach profile.');
        if (e.code === 'P2025') throw new NotFoundException('Coach profile not found');
      }
      throw e;
    }
  }
}
