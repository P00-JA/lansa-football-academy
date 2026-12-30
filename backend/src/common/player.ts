import { BadRequestException } from '@nestjs/common';
import { AgeCategory } from '@prisma/client';
import { normalizePhone } from './phone';

export function ageOn(dob: Date, today = new Date()) {
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
  return age;
}

export function categoryFor(age: number): AgeCategory {
  if (age <= 9) return AgeCategory.AGE_4_9;
  if (age <= 15) return AgeCategory.AGE_10_15;
  if (age <= 18) return AgeCategory.AGE_16_18;
  return AgeCategory.AGE_19_PLUS;
}

export function phoneOrFail(raw: string) {
  const phone = normalizePhone(raw);
  if (!phone) throw new BadRequestException('Enter a valid phone number');
  return phone;
}

/** Parses a date of birth and checks the player is old enough to join. */
export function dobOrFail(raw: string) {
  const dob = new Date(raw);
  const age = ageOn(dob);
  if (Number.isNaN(age) || age > 90 || dob > new Date()) throw new BadRequestException('Enter a valid date of birth');
  if (age < 4) throw new BadRequestException('Players must be at least 4 years old');
  return { dob, age };
}
