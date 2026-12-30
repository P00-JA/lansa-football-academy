import {
  BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Logger, Module, NotFoundException, Param, Patch, Post, Put, Query, Req,
} from '@nestjs/common';
import { AgeCategory, MatchStatus, Role } from '@prisma/client';
import {
  ArrayMaxSize, IsArray, IsBoolean, IsDateString, IsEnum, IsInt, IsOptional, IsString, Length, Matches, Max, MaxLength, Min, ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma.service';
import { Roles } from '../auth/auth.guard';
import { ALL_CATEGORIES, AuthUser, CoachService, isLead } from './coach.service';

const trim = ({ value }) => (typeof value === 'string' ? value.trim() : value);
const STAFF = [Role.SUPERADMIN, Role.HEADCOACH, Role.COACH];

// ---------- DTOs ----------

class AttendanceRecord {
  @IsString() studentId: string;
  @IsBoolean() present: boolean;
}
class AttendanceDto {
  @IsEnum(AgeCategory) category: AgeCategory;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) date: string;
  @IsArray() @ArrayMaxSize(300) @ValidateNested({ each: true }) @Type(() => AttendanceRecord) records: AttendanceRecord[];
}
class MarksDto {
  @IsString() studentId: string;
  @IsInt() @Min(1, { message: 'Marks must be between 1 and 10' }) @Max(10, { message: 'Marks must be between 1 and 10' }) marks: number;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(60) note?: string;
}
class ReviewDto {
  @IsString() studentId: string;
  @IsInt() @Min(0, { message: 'Rating must be between 0 and 10' }) @Max(10, { message: 'Rating must be between 0 and 10' }) rating: number;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(600) comment?: string;
  @IsOptional() @IsString() matchId?: string;
}
class CategoriesDto {
  @IsArray() @IsEnum(AgeCategory, { each: true }) categories: AgeCategory[];
}
class MatchDto {
  @IsOptional() @IsBoolean() isHome?: boolean;
  @Transform(trim) @IsString() @Length(2, 80) title: string;
  @Transform(trim) @IsString() @Length(2, 80) opponent: string;
  @Transform(trim) @IsString() @Length(2, 120) venue: string;
  @IsDateString({}, { message: 'Pick the match date and time' }) matchDate: string;
  @IsOptional() @IsEnum(AgeCategory) category?: AgeCategory | null;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(600) details?: string;
}
class MatchUpdateDto {
  @IsOptional() @IsBoolean() isHome?: boolean;
  @Transform(trim) @IsOptional() @IsString() @Length(2, 80) title?: string;
  @Transform(trim) @IsOptional() @IsString() @Length(2, 80) opponent?: string;
  @Transform(trim) @IsOptional() @IsString() @Length(2, 120) venue?: string;
  @IsOptional() @IsDateString() matchDate?: string;
  @IsOptional() @IsEnum(AgeCategory) category?: AgeCategory | null;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(600) details?: string;
}
class GoalDto {
  @IsOptional() @IsString() studentId?: string;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(60) name?: string;
  @IsOptional() @IsInt() @Min(1) @Max(130) minute?: number;
  @IsOptional() @IsBoolean() penalty?: boolean;
}
class ResultDto {
  @IsEnum(MatchStatus) status: MatchStatus;
  @IsOptional() @IsInt() @Min(0) @Max(99) ourScore?: number;
  @IsOptional() @IsInt() @Min(0) @Max(99) theirScore?: number;
  @IsOptional() @IsBoolean() isHome?: boolean;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(1200) summary?: string;
  @IsOptional() @IsString() motmStudentId?: string | null;
  @IsOptional() @IsArray() @ArrayMaxSize(99) @ValidateNested({ each: true }) @Type(() => GoalDto) goals?: GoalDto[];
}
class GalleryDto {
  @IsString() albumId: string;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(80) title?: string;
  @IsString() @MaxLength(400) imageUrl: string;
  @IsString() @MaxLength(200) publicId: string;
}
class AlbumDto {
  @Transform(trim) @IsString() @Length(2, 60, { message: 'Album name must be 2–60 characters' }) title: string;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(300) description?: string;
}
class AlbumUpdateDto {
  @Transform(trim) @IsOptional() @IsString() @Length(2, 60) title?: string;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(300) description?: string;
  @IsOptional() @IsInt() @Min(0) @Max(999) sortOrder?: number;
}

// ---------- Coach tools ----------

@Roles(...STAFF)
@Controller('coach')
class CoachController {
  constructor(private c: CoachService) {}

  @Get('scope') scope(@Req() r) { return this.c.scope(r.user); }

  @Get('players')
  players(@Req() r, @Query('category') category?: AgeCategory) { return this.c.players(r.user, category || undefined); }

  @Get('players/:id') player(@Req() r, @Param('id') id: string) { return this.c.player(r.user, id); }

  @Get('attendance')
  sheet(@Req() r, @Query('category') category: AgeCategory, @Query('date') date: string) { return this.c.attendanceSheet(r.user, category, date); }

  @Put('attendance')
  save(@Req() r, @Body() d: AttendanceDto) { return this.c.saveAttendance(r.user, d.category, d.date, d.records); }

  @Post('marks') marks(@Req() r, @Body() d: MarksDto) { return this.c.addMarks(r.user, d.studentId, d.marks, d.note); }
  @Delete('marks/:id') delMarks(@Req() r, @Param('id') id: string) { return this.c.remove(r.user, 'mark', id); }

  @Post('reviews') review(@Req() r, @Body() d: ReviewDto) { return this.c.addReview(r.user, d.studentId, d.rating, d.comment, d.matchId); }
  @Delete('reviews/:id') delReview(@Req() r, @Param('id') id: string) { return this.c.remove(r.user, 'review', id); }

  @Roles(Role.SUPERADMIN, Role.HEADCOACH)
  @Get('coaches') coaches() { return this.c.coaches(); }

  @Roles(Role.SUPERADMIN, Role.HEADCOACH)
  @Patch('coaches/:id')
  setCategories(@Param('id') id: string, @Body() d: CategoriesDto) { return this.c.setCategories(id, d.categories); }
}

// ---------- Matches (staff create; the public list stays at GET /dashboard/matches) ----------

@Roles(...STAFF)
@Controller('matches')
class MatchesController {
  constructor(private p: PrismaService, private c: CoachService) {}

  /** Results can be entered by the head coach / admin, the coach who added the match, or a coach of that squad. */
  private async scorable(u: AuthUser, id: string) {
    const m = await this.p.match.findUnique({ where: { id } });
    if (!m) throw new NotFoundException('Match not found');
    if (isLead(u) || m.createdById === u.sub) return m;
    const mine = await this.c.categoriesFor(u);
    if (m.category ? mine.includes(m.category) : mine.length > 0) return m;
    throw new ForbiddenException('Only coaches of this squad, the head coach or admin can enter this result.');
  }

  /** Full match details for staff, including scorer ids, so the result form can be edited. */
  @Get(':id')
  async one(@Param('id') id: string) {
    const m = await this.p.match.findUnique({ where: { id }, include: { goals: { orderBy: { sortOrder: 'asc' } } } });
    if (!m) throw new NotFoundException('Match not found');
    return m;
  }

  @Put(':id/result')
  async result(@Req() r, @Param('id') id: string, @Body() d: ResultDto) {
    await this.scorable(r.user, id);
    if (d.status === MatchStatus.SCHEDULED) {
      await this.p.matchGoal.deleteMany({ where: { matchId: id } });
      return this.p.match.update({ where: { id }, data: { status: d.status, ourScore: null, theirScore: null, motmStudentId: null } });
    }
    if (d.ourScore == null || d.theirScore == null) throw new BadRequestException('Enter both scores');
    const goals = d.goals || [];
    if (goals.length > d.ourScore) throw new BadRequestException(`You listed ${goals.length} scorers but Lansa scored ${d.ourScore}`);
    const ids = [...goals.map((g) => g.studentId), d.motmStudentId].filter(Boolean);
    const students = ids.length ? await this.p.student.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } }) : [];
    const nameOf = Object.fromEntries(students.map((s) => [s.id, s.name]));
    const rows = goals.map((g, i) => {
      const name = g.studentId ? nameOf[g.studentId] : g.name;
      if (!name) throw new BadRequestException(`Pick or type the scorer for goal ${i + 1}`);
      return { matchId: id, studentId: g.studentId && nameOf[g.studentId] ? g.studentId : null, name, minute: g.minute ?? null, penalty: !!g.penalty, sortOrder: i };
    });
    if (d.motmStudentId && !nameOf[d.motmStudentId]) throw new BadRequestException('Player of the match not found');
    await this.p.$transaction([
      this.p.matchGoal.deleteMany({ where: { matchId: id } }),
      this.p.matchGoal.createMany({ data: rows }),
      this.p.match.update({
        where: { id },
        data: {
          status: d.status, ourScore: d.ourScore, theirScore: d.theirScore,
          ...(d.isHome !== undefined ? { isHome: d.isHome } : {}),
          summary: d.summary || null, motmStudentId: d.motmStudentId || null,
        },
      }),
    ]);
    return this.one(id);
  }

  private async editable(u: AuthUser, id: string) {
    const m = await this.p.match.findUnique({ where: { id } });
    if (!m) throw new NotFoundException('Match not found');
    if (!isLead(u) && m.createdById !== u.sub) throw new ForbiddenException('Only the coach who added this match, the head coach or admin can change it.');
    return m;
  }

  @Post()
  create(@Req() r, @Body() d: MatchDto) {
    return this.p.match.create({ data: { ...d, matchDate: new Date(d.matchDate), category: d.category ?? null, details: d.details || null, createdById: r.user.sub } });
  }

  @Patch(':id')
  async update(@Req() r, @Param('id') id: string, @Body() d: MatchUpdateDto) {
    await this.editable(r.user, id);
    return this.p.match.update({ where: { id }, data: { ...d, ...(d.matchDate ? { matchDate: new Date(d.matchDate) } : {}) } });
  }

  @Delete(':id')
  async remove(@Req() r, @Param('id') id: string) {
    await this.editable(r.user, id);
    await this.p.performanceReview.updateMany({ where: { matchId: id }, data: { matchId: null } });
    await this.p.match.delete({ where: { id } });
    return { ok: true };
  }
}

// ---------- Gallery: photos go straight from the browser to Cloudinary using a signature from here ----------

const FOLDER = 'lansa-gallery';
function cloud() {
  const name = process.env.CLOUDINARY_CLOUD_NAME;
  const key = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  return name && key && secret ? { name, key, secret } : null;
}
/** Cloudinary signature: sorted params joined with "&", then the API secret, SHA-1. */
function sign(params: Record<string, string | number>, secret: string) {
  const base = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&');
  return createHash('sha1').update(base + secret).digest('hex');
}

@Roles(...STAFF)
@Controller('gallery')
class GalleryController {
  private log = new Logger('Gallery');
  constructor(private p: PrismaService) {}

  @Get('upload-config')
  config() {
    const c = cloud();
    if (!c) return { enabled: false };
    const timestamp = Math.floor(Date.now() / 1000);
    return { enabled: true, cloudName: c.name, apiKey: c.key, folder: FOLDER, timestamp, signature: sign({ folder: FOLDER, timestamp }, c.secret) };
  }

  @Post()
  create(@Req() r, @Body() d: GalleryDto) {
    const c = cloud();
    if (!c) throw new BadRequestException('Photo uploads aren’t set up yet.');
    // Only accept files that were uploaded to our own Cloudinary folder.
    if (!d.imageUrl.startsWith(`https://res.cloudinary.com/${c.name}/image/upload/`) || !d.publicId.startsWith(`${FOLDER}/`)) {
      throw new BadRequestException('That photo didn’t upload correctly. Please try again.');
    }
    return this.p.galleryAlbum.findUnique({ where: { id: d.albumId } }).then((album) => {
      if (!album) throw new BadRequestException('That album no longer exists. Refresh and pick another.');
      return this.p.galleryItem.create({
        data: { albumId: album.id, title: d.title || '', imageUrl: d.imageUrl, publicId: d.publicId, createdByRole: r.user.role, createdById: r.user.sub },
      });
    });
  }

  // ---------- Albums ----------

  /** Staff view: every album with its photos (including empty albums). */
  @Get('albums')
  albums() {
    return this.p.galleryAlbum.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: { items: { orderBy: { createdAt: 'asc' } } },
    });
  }

  @Post('albums')
  createAlbum(@Req() r, @Body() d: AlbumDto) {
    return this.p.galleryAlbum.create({ data: { title: d.title, description: d.description || null, createdById: r.user.sub } });
  }

  private async albumEditable(u: AuthUser, id: string) {
    const a = await this.p.galleryAlbum.findUnique({ where: { id }, include: { items: true } });
    if (!a) throw new NotFoundException('Album not found');
    if (!isLead(u) && a.createdById !== u.sub) throw new ForbiddenException('Only the person who created this album, the head coach or admin can change it.');
    return a;
  }

  @Patch('albums/:id')
  async updateAlbum(@Req() r, @Param('id') id: string, @Body() d: AlbumUpdateDto) {
    await this.albumEditable(r.user, id);
    return this.p.galleryAlbum.update({ where: { id }, data: { ...d, ...(d.description !== undefined ? { description: d.description || null } : {}) } });
  }

  /** Empty albums can be deleted by their creator; the head coach / admin can delete an album together with its photos. */
  @Delete('albums/:id')
  async deleteAlbum(@Req() r, @Param('id') id: string) {
    const a = await this.albumEditable(r.user, id);
    if (a.items.length && !isLead(r.user)) throw new ForbiddenException('Remove the photos first, or ask the head coach or admin to delete the whole album.');
    for (const item of a.items) this.destroy(item.publicId);
    await this.p.galleryItem.deleteMany({ where: { albumId: id } });
    await this.p.galleryAlbum.delete({ where: { id } });
    return { ok: true };
  }

  private destroy(publicId: string | null) {
    const c = cloud();
    if (!c || !publicId) return;
    const timestamp = Math.floor(Date.now() / 1000);
    const body = new URLSearchParams({ public_id: publicId, timestamp: String(timestamp), api_key: c.key, signature: sign({ public_id: publicId, timestamp }, c.secret) });
    fetch(`https://api.cloudinary.com/v1_1/${c.name}/image/destroy`, { method: 'POST', body })
      .catch((e) => this.log.warn(`Could not delete ${publicId} from Cloudinary: ${e.message}`));
  }

  @Delete(':id')
  async remove(@Req() r, @Param('id') id: string) {
    const item = await this.p.galleryItem.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('Already removed');
    if (!isLead(r.user) && item.createdById !== r.user.sub) throw new ForbiddenException('Only the person who added this photo, the head coach or admin can remove it.');
    await this.p.galleryItem.delete({ where: { id } });
    this.destroy(item.publicId);
    return { ok: true };
  }
}

@Module({ controllers: [CoachController, MatchesController, GalleryController], providers: [CoachService] })
export class CoachModule {}

export { ALL_CATEGORIES };
