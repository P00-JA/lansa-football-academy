import { Injectable } from '@nestjs/common';
import { AgeCategory } from '@prisma/client';
import { PrismaService } from '../prisma.service';
import { phoneOrFail } from '../common/player';
import type { SettingsDto } from './settings.controller';

const ID = 'main';
const GROUPS = {
  AGE_4_9: ['waGroup4to9', 'WHATSAPP_GROUP_4_9'],
  AGE_10_15: ['waGroup10to15', 'WHATSAPP_GROUP_10_15'],
  AGE_16_18: ['waGroup16to18', 'WHATSAPP_GROUP_16_18'],
  AGE_19_PLUS: ['waGroup19plus', 'WHATSAPP_GROUP_19_PLUS'],
} as const satisfies Record<AgeCategory, readonly [string, string]>;

/**
 * Contact, group and payment details the Super Admin edits under Admin > Settings.
 * null = never set (use the built-in default); '' = deliberately removed.
 */
@Injectable()
export class SettingsService {
  constructor(private p: PrismaService) {}

  private row() {
    return this.p.academySettings.findUnique({ where: { id: ID } });
  }

  /** Safe for anyone to see: used in the website's header, footer and contact buttons. */
  async publicInfo() {
    const s = await this.row();
    return { phone: s?.phone ?? null, whatsapp: s?.whatsapp ?? null, instagram: s?.instagram ?? null };
  }

  async adminView() {
    const s = await this.row();
    const groups = Object.fromEntries(
      Object.values(GROUPS).map(([key, env]) => [key, s?.[key] ?? process.env[env] ?? '']),
    ) as Record<(typeof GROUPS)[AgeCategory][0], string>;
    return {
      phone: s?.phone ?? null, whatsapp: s?.whatsapp ?? null, instagram: s?.instagram ?? null,
      ...groups, upiId: s?.upiId ?? '', upiName: s?.upiName ?? '', upiQr: s?.upiQr ?? '', updatedAt: s?.updatedAt ?? null,
    };
  }

  async save(d: SettingsDto, userId: string) {
    const data = {
      ...d, phone: phoneOrFail(d.phone), whatsapp: d.whatsapp ? phoneOrFail(d.whatsapp) : '', updatedById: userId,
    };
    await this.p.academySettings.upsert({ where: { id: ID }, update: data, create: { id: ID, ...data } });
    return this.adminView();
  }

  /** The invite link for a player's squad. Only given to enrolled players. */
  async groupLink(category: AgeCategory) {
    const [key, env] = GROUPS[category];
    return ((await this.row())?.[key] ?? process.env[env]) || null;
  }

  /** How to pay the academy by UPI, or null if it hasn't been set up. Only given to enrolled players. */
  async upi() {
    const s = await this.row();
    if (!s?.upiId && !s?.upiQr) return null;
    return { id: s.upiId || null, name: s.upiName || 'Lansa Football Academy', qr: s.upiQr || null };
  }
}
