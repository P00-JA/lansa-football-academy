import { Body, Controller, Get, Injectable, Module, NotFoundException, OnModuleInit, Param, Patch, Post } from '@nestjs/common';
import { DurationUnit, Plan, Role } from '@prisma/client';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, Length, Max, MaxLength, Min } from 'class-validator';
import { Transform } from 'class-transformer';
import { PrismaService } from '../prisma.service';
import { Public, Roles } from '../auth/auth.guard';

const trim = ({ value }) => (typeof value === 'string' ? value.trim() : value);
const emptyToNull = ({ value }) => (typeof value === 'string' ? value.trim() || null : value);

/** Starting plans, created once when the plans table is empty. The admin can change them afterwards. */
const DEFAULT_PLANS = [
  { name: 'Free Trial', price: 0, durationValue: 7, durationUnit: DurationUnit.DAYS, note: 'Trial access', isTrial: true },
  { name: '1 Month', price: 1500, durationValue: 1, durationUnit: DurationUnit.MONTHS, note: 'Monthly' },
  { name: '3 Months', price: 2899, durationValue: 3, durationUnit: DurationUnit.MONTHS, note: 'Save on the quarterly plan' },
  { name: '6 Months', price: 5000, durationValue: 6, durationUnit: DurationUnit.MONTHS, note: 'Half a season', tag: 'Popular' },
  { name: '1 Year', price: 14000, durationValue: 12, durationUnit: DurationUnit.MONTHS, note: 'The full season', tag: 'Best value' },
];

/** The date a membership on `plan` starting at `start` runs until. */
export function planEnd(start: Date, plan: Pick<Plan, 'durationValue' | 'durationUnit'>) {
  const end = new Date(start);
  if (plan.durationUnit === DurationUnit.DAYS) end.setDate(end.getDate() + plan.durationValue);
  else end.setMonth(end.getMonth() + plan.durationValue);
  return end;
}

const publicFields = {
  id: true, name: true, price: true, durationValue: true, durationUnit: true, note: true, tag: true, isTrial: true, sortOrder: true,
} as const;

@Injectable()
export class PlansService implements OnModuleInit {
  constructor(private p: PrismaService) {}

  async onModuleInit() {
    if ((await this.p.plan.count()) === 0) {
      await this.p.plan.createMany({ data: DEFAULT_PLANS.map((d, i) => ({ ...d, sortOrder: i })) });
    }
  }

  listActive() {
    return this.p.plan.findMany({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { price: 'asc' }], select: publicFields });
  }

  listAll() {
    return this.p.plan.findMany({
      orderBy: [{ active: 'desc' }, { sortOrder: 'asc' }, { price: 'asc' }],
      include: { _count: { select: { registrations: true } } },
    });
  }

  /** An active plan by id, or a 404 the parent can understand. */
  async getActive(id: string) {
    const plan = await this.p.plan.findFirst({ where: { id, active: true } });
    if (!plan) throw new NotFoundException('That plan is no longer available. Please choose another.');
    return plan;
  }
}

class PlanDto {
  @Transform(trim) @IsString() @Length(2, 40) name: string;
  @IsInt() @Min(0) @Max(1_000_000) price: number;
  @IsInt() @Min(1) @Max(1000) durationValue: number;
  @IsEnum(DurationUnit) durationUnit: DurationUnit;
  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(80) note?: string | null;
  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(20) tag?: string | null;
  @IsOptional() @IsBoolean() isTrial?: boolean;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsInt() @Min(0) @Max(999) sortOrder?: number;
}

class PlanUpdateDto {
  @Transform(trim) @IsOptional() @IsString() @Length(2, 40) name?: string;
  @IsOptional() @IsInt() @Min(0) @Max(1_000_000) price?: number;
  @IsOptional() @IsInt() @Min(1) @Max(1000) durationValue?: number;
  @IsOptional() @IsEnum(DurationUnit) durationUnit?: DurationUnit;
  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(80) note?: string | null;
  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(20) tag?: string | null;
  @IsOptional() @IsBoolean() isTrial?: boolean;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsInt() @Min(0) @Max(999) sortOrder?: number;
}

@Controller()
class PlansController {
  constructor(private plans: PlansService, private p: PrismaService) {}

  /** Public: the plans shown on the website and at sign-up. */
  @Public()
  @Get('plans')
  list() {
    return this.plans.listActive();
  }

  @Roles(Role.SUPERADMIN)
  @Get('admin/plans')
  listAll() {
    return this.plans.listAll();
  }

  @Roles(Role.SUPERADMIN)
  @Post('admin/plans')
  create(@Body() d: PlanDto) {
    return this.p.plan.create({ data: d });
  }

  /**
   * Plans are never deleted — existing registrations keep their own copy of name and price,
   * so editing or switching a plan off only affects new sign-ups.
   */
  @Roles(Role.SUPERADMIN)
  @Patch('admin/plans/:id')
  async update(@Param('id') id: string, @Body() d: PlanUpdateDto) {
    if (!(await this.p.plan.findUnique({ where: { id } }))) throw new NotFoundException('Plan not found');
    return this.p.plan.update({ where: { id }, data: d });
  }
}

@Module({ controllers: [PlansController], providers: [PlansService], exports: [PlansService] })
export class PlansModule {}
