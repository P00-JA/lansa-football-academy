// Creates the first Super Admin, or resets their password if they are locked out.
// Usage: set ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters) in the environment, then run `npm run prisma:seed`.
import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const p = new PrismaClient();

async function main() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  if (!email.includes('@') || password.length < 12) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 12 characters) first.');
  }
  const existing = await p.user.findUnique({ where: { email } });
  if (existing && existing.role !== Role.SUPERADMIN) throw new Error('That email belongs to an account that is not a Super Admin.');
  const passwordHash = await bcrypt.hash(password, 12);
  await p.user.upsert({
    where: { email }, update: { passwordHash, active: true }, create: { email, name: 'Academy Admin', passwordHash, role: Role.SUPERADMIN },
  });
  console.log(existing ? 'Super Admin password updated.' : 'Super Admin created.');
}

main()
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => p.$disconnect());
