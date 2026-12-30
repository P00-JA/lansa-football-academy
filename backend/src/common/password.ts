import { randomBytes } from 'crypto';

/** A readable temporary password, e.g. "lansa-7k2m-q9xd". It should be changed after logging in. */
export function tempPassword() {
  const s = randomBytes(6).toString('base64url').toLowerCase().replace(/[^a-z0-9]/g, 'x');
  return `lansa-${s.slice(0, 4)}-${s.slice(4, 8)}`;
}
