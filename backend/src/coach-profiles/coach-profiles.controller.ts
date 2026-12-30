import { Body, Controller, Delete, Get, Header, Param, Patch, Post, Put, Req, StreamableFile } from '@nestjs/common';
import { IsBoolean, IsInt, IsOptional, IsString, Length, Matches, Max, MaxLength, Min } from 'class-validator';
import { Transform } from 'class-transformer';
import { Role } from '@prisma/client';
import { Public, Roles } from '../auth/auth.guard';
import { CoachProfilesService } from './coach-profiles.service';

const trim = ({ value }) => (typeof value === 'string' ? value.trim() : value);

export class OwnProfileDto {
  @Transform(trim) @IsString() @Length(2, 80, { message: 'Enter the coach’s name' }) name: string;
  @Transform(trim) @IsString() @MaxLength(1200, { message: 'Keep the description under 1,200 characters' }) bio: string;
  /** Resized in the browser and sent as a data URL. '' removes it. */
  @MaxLength(300_000, { message: 'That photo is too large' })
  @Matches(/^(data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*)?$/, { message: 'Choose a photo (PNG or JPG)' }) photo: string;
}

export class AdminProfileDto extends OwnProfileDto {
  @Transform(trim) @IsString() @MaxLength(60) title: string;
  @IsBoolean() visible: boolean;
  @IsInt() @Min(0) @Max(999) sortOrder: number;
  /** Staff login that may edit this profile. */
  @IsOptional() @IsString() @MaxLength(40) userId?: string;
}

@Controller()
export class CoachProfilesController {
  constructor(private s: CoachProfilesService) {}

  @Public() @Get('coaches')
  list() {
    return this.s.publicList();
  }

  @Public() @Get('coaches/:id/photo')
  @Header('Cache-Control', 'public, max-age=86400')
  @Header('X-Content-Type-Options', 'nosniff')
  async photo(@Param('id') id: string) {
    const { type, data } = await this.s.photo(id);
    return new StreamableFile(data, { type });
  }

  @Roles(Role.COACH, Role.HEADCOACH) @Get('coach/profile')
  own(@Req() req) {
    return this.s.own(req.user.sub);
  }

  @Roles(Role.COACH, Role.HEADCOACH) @Put('coach/profile')
  saveOwn(@Req() req, @Body() d: OwnProfileDto) {
    return this.s.saveOwn(req.user.sub, d);
  }

  @Roles(Role.SUPERADMIN) @Get('admin/coaches')
  adminList() {
    return this.s.adminList();
  }

  @Roles(Role.SUPERADMIN) @Post('admin/coaches')
  create(@Body() d: AdminProfileDto) {
    return this.s.create(d);
  }

  @Roles(Role.SUPERADMIN) @Patch('admin/coaches/:id')
  update(@Param('id') id: string, @Body() d: AdminProfileDto) {
    return this.s.update(id, d);
  }

  @Roles(Role.SUPERADMIN) @Delete('admin/coaches/:id')
  remove(@Param('id') id: string) {
    return this.s.remove(id);
  }
}
