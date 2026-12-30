import { Body, Controller, Get, Put, Req } from '@nestjs/common';
import { IsString, Matches, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { Role } from '@prisma/client';
import { Public, Roles } from '../auth/auth.guard';
import { SettingsService } from './settings.service';

const trim = ({ value }) => (typeof value === 'string' ? value.trim() : value);
const PHONE = /^\+?[0-9\s()-]{8,18}$/;
const OPTIONAL_PHONE = /^(\+?[0-9\s()-]{8,18})?$/;
// Links are shown to families, so only the real sites are accepted.
const GROUP = /^(https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9?=&_%./-]+)?$/;
const INSTAGRAM = /^(https:\/\/www\.instagram\.com\/[A-Za-z0-9._]{1,30}\/)?$/;
const groupMsg = { message: 'WhatsApp group links must start with https://chat.whatsapp.com/' };

/** Accepts "@name", "name" or any instagram.com profile link. */
function instagram({ value }) {
  if (typeof value !== 'string' || !value.trim()) return typeof value === 'string' ? '' : value;
  const v = value.trim();
  const name = /^(?:https?:\/\/)?(?:www\.|m\.)?instagram\.com\/([A-Za-z0-9._]{1,30})\/?(?:[?#].*)?$/i.exec(v)?.[1] ?? /^@?([A-Za-z0-9._]{1,30})$/.exec(v)?.[1];
  return name ? `https://www.instagram.com/${name}/` : v;
}

export class SettingsDto {
  @Transform(trim) @Matches(PHONE, { message: 'Enter a valid phone number' }) phone: string;
  @Transform(trim) @Matches(OPTIONAL_PHONE, { message: 'Enter a valid WhatsApp number' }) whatsapp: string;
  @Transform(instagram) @Matches(INSTAGRAM, { message: 'Enter an Instagram profile link or username' }) instagram: string;

  @Transform(trim) @MaxLength(200) @Matches(GROUP, groupMsg) waGroup4to9: string;
  @Transform(trim) @MaxLength(200) @Matches(GROUP, groupMsg) waGroup10to15: string;
  @Transform(trim) @MaxLength(200) @Matches(GROUP, groupMsg) waGroup16to18: string;
  @Transform(trim) @MaxLength(200) @Matches(GROUP, groupMsg) waGroup19plus: string;

  @Transform(trim) @Matches(/^([A-Za-z0-9._-]{2,100}@[A-Za-z][A-Za-z0-9]{1,40})?$/, { message: 'Enter a valid UPI ID, such as name@okaxis' }) upiId: string;
  @Transform(trim) @IsString() @MaxLength(80) upiName: string;
  /** A small picture, sent as a data URL and kept in the database. */
  @MaxLength(400_000, { message: 'The QR picture is too large' })
  @Matches(/^(data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*)?$/, { message: 'Upload the QR code as a picture' }) upiQr: string;
}

@Controller()
export class SettingsController {
  constructor(private s: SettingsService) {}

  @Public() @Get('settings')
  publicInfo() {
    return this.s.publicInfo();
  }

  @Roles(Role.SUPERADMIN) @Get('admin/settings')
  adminView() {
    return this.s.adminView();
  }

  @Roles(Role.SUPERADMIN) @Put('admin/settings')
  save(@Req() req, @Body() d: SettingsDto) {
    return this.s.save(d, req.user.sub);
  }
}
