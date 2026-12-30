// Creates (or with "clean" removes) sample accounts for every role. All emails end in @lansa.test.
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const p = new PrismaClient();
const DOMAIN = '@lansa.test';
const PASSWORD = 'Test@1234';
// These accounts use a published password, so they must never reach a live database.
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL || '')) {
  console.error('sample-users only runs against a database on this computer.');
  process.exit(1);
}
const DAY = 864e5;
const now = Date.now();
const daysAgo = (n) => new Date(now - n * DAY);
const dobForAge = (age) => new Date(new Date().getFullYear() - age, 3, 15);
const cat = (age) => (age <= 9 ? 'AGE_4_9' : age <= 15 ? 'AGE_10_15' : age <= 18 ? 'AGE_16_18' : 'AGE_19_PLUS');
function endOf(start, plan) {
  const d = new Date(start);
  if (plan.durationUnit === 'DAYS') d.setDate(d.getDate() + plan.durationValue);
  else d.setMonth(d.getMonth() + plan.durationValue);
  return d;
}

async function clean() {
  const users = await p.user.findMany({ where: { email: { endsWith: DOMAIN } }, include: { student: true } });
  for (const u of users) {
    if (u.student) {
      const sid = u.student.id;
      await p.leaderboardMark.deleteMany({ where: { studentId: sid } });
      await p.attendance.deleteMany({ where: { studentId: sid } });
      await p.performanceReview.deleteMany({ where: { studentId: sid } });
      await p.feePayment.deleteMany({ where: { studentId: sid } });
      await p.registration.deleteMany({ where: { studentId: sid } });
      await p.student.delete({ where: { id: sid } });
    }
    await p.coach.deleteMany({ where: { userId: u.id } });
    await p.user.delete({ where: { id: u.id } });
  }
  const m = await p.match.deleteMany({ where: { title: { endsWith: '(sample)' } } });
  const g = await p.galleryItem.deleteMany({ where: { OR: [{ title: { endsWith: '(sample)' } }, { imageUrl: { startsWith: '/samples/' } }] } });
  const a = await p.galleryAlbum.deleteMany({ where: { title: { endsWith: '(sample)' } } });
  console.log(`removed ${users.length} test users, ${m.count} sample matches, ${a.count} sample albums, ${g.count} sample photos`);
}

async function seed() {
  await clean();
  const hash = await bcrypt.hash(PASSWORD, 12);
  const plans = Object.fromEntries((await p.plan.findMany()).map((x) => [x.name, x]));

  // Staff
  const staff = [
    ['headcoach', 'HEADCOACH', 'Arjun Menon', '+919000000101', true, []],
    ['coach', 'COACH', 'Rahul Nair', '+919000000102', true, ['AGE_10_15', 'AGE_16_18']],
    ['coach2', 'COACH', 'Vivek Das', '+919000000103', false, ['AGE_4_9']], // deactivated
  ];
  const coaches = {}; // key -> user id (marks and reviews record the author's user id)
  for (const [key, role, name, phone, active, categories] of staff) {
    const u = await p.user.create({ data: { email: key + DOMAIN, phone, name, role, active, passwordHash: hash } });
    await p.coach.create({ data: { userId: u.id, name, phone, categories } });
    coaches[key] = u.id;
  }

  // Parents / players in every state the admin and dashboard can show
  const players = [
    { key: 'parent.trial', name: 'Aditya Kumar', age: 7, guardian: 'Suresh Kumar', plan: 'Free Trial', state: 'pending', medical: null },
    { key: 'parent.pending', name: 'Riya Shah', age: 12, guardian: 'Pooja Shah', plan: '3 Months', state: 'pending', medical: 'Peanut allergy' },
    { key: 'parent.active', name: 'Kiran Pillai', age: 14, guardian: 'Anil Pillai', plan: '6 Months', state: 'active', startedDaysAgo: 30, method: 'UPI', marks: [8, 6, 9, 7], review: [8, 'Excellent first touch and vision. Keep working on your weaker foot.'] },
    { key: 'parent.ending', name: 'Meera Joseph', age: 17, guardian: 'Thomas Joseph', plan: '1 Month', state: 'active', startedDaysAgo: 26, method: 'CASH', marks: [5, 7, 6], review: [7, 'Strong in the tackle. Scan more before receiving.'] },
    { key: 'player.unpaid', name: 'Sanjay Thomas', age: 22, guardian: null, plan: '1 Month', state: 'confirmed-unpaid', startedDaysAgo: 2, marks: [4], medical: 'Recovering from ankle sprain' },
    { key: 'parent.expired', name: 'Neha Rao', age: 11, guardian: 'Lakshmi Rao', plan: '1 Month', state: 'expired', startedDaysAgo: 45, method: 'CASH', marks: [3, 5], review: [7, 'Good energy. Work on passing accuracy.'] },
  ];
  const sid = {};
  let i = 0;
  for (const pl of players) {
    i++;
    const phone = `+9190000002${String(i).padStart(2, '0')}`;
    const plan = plans[pl.plan];
    const u = await p.user.create({ data: { email: pl.key + DOMAIN, phone, role: 'STUDENT_PARENT', passwordHash: hash } });
    const s = await p.student.create({
      data: {
        userId: u.id, name: pl.name, phone, dateOfBirth: dobForAge(pl.age), ageCategory: cat(pl.age),
        guardianName: pl.guardian, guardianPhone: pl.guardian ? phone : null, medicalNotes: pl.medical || null,
        consentAt: daysAgo(pl.startedDaysAgo || 1), photoConsent: i % 2 === 0,
      },
    });
    sid[pl.key] = s.id;
    const confirmed = pl.state !== 'pending';
    const startsAt = confirmed ? daysAgo(pl.startedDaysAgo) : null;
    const reg = await p.registration.create({
      data: {
        studentId: s.id, planId: plan.id, plan: plan.name, amount: plan.price, confirmed,
        confirmedAt: startsAt, startsAt, endsAt: startsAt ? endOf(startsAt, plan) : null,
        createdAt: daysAgo((pl.startedDaysAgo || 1) + 1),
      },
    });
    if (plan.price > 0) {
      const paid = ['active', 'expired'].includes(pl.state);
      await p.feePayment.create({
        data: {
          studentId: s.id, registrationId: reg.id, amount: plan.price, plan: plan.name,
          status: paid ? 'PAID' : 'PENDING', method: paid ? pl.method : null, paidAt: paid ? startsAt : null,
          providerRef: paid && pl.method === 'UPI' ? 'UPI-SAMPLE-0001' : null,
        },
      });
    }
    for (const [k, m] of (pl.marks || []).entries()) {
      await p.leaderboardMark.create({ data: { studentId: s.id, coachId: coaches.coach, marks: m, category: cat(pl.age), createdAt: daysAgo(20 - k * 5) } });
    }
    if (pl.state === 'active' || pl.state === 'confirmed-unpaid') {
      // Training every third day over the last month; mostly present.
      for (let d = 1; d <= Math.min(pl.startedDaysAgo, 28); d += 3) {
        const day = new Date(new Date(now - d * DAY).toISOString().slice(0, 10) + 'T00:00:00.000Z');
        await p.attendance.create({ data: { studentId: s.id, date: day, present: (d + i) % 5 !== 0, category: cat(pl.age), markedById: coaches.coach } });
      }
    }
    if (pl.review) {
      await p.performanceReview.create({ data: { studentId: s.id, coachId: coaches.headcoach, rating: pl.review[0], comment: pl.review[1] } });
    }
  }

  const HOUR = 36e5;
  const matches = [
    { title: 'U-15 Friendly (sample)', opponent: 'City Juniors FC', venue: 'Academy Ground', matchDate: new Date(now + 6 * DAY), category: 'AGE_10_15', details: 'Kick-off 4:30 PM. Report by 3:45 PM in home kit.' },
    { title: 'U-18 League Match (sample)', opponent: 'Harbour United', venue: 'District Stadium', matchDate: new Date(now + 13 * DAY), category: 'AGE_16_18', isHome: false, details: 'Bring both kits.' },
    {
      title: 'U-15 Cup Round 1 (sample)', opponent: 'Riverside Academy', venue: 'Academy Ground', matchDate: new Date(now - 9 * DAY), category: 'AGE_10_15',
      status: 'FINISHED', ourScore: 3, theirScore: 1, motmStudentId: sid['parent.active'],
      summary: 'A sharp first half put us 2–0 up. Riverside pulled one back after the break, but a late penalty sealed it.',
      goals: [{ studentId: sid['parent.active'], name: 'Kiran Pillai', minute: 12 }, { studentId: sid['parent.expired'], name: 'Neha Rao', minute: 34 }, { studentId: sid['parent.active'], name: 'Kiran Pillai', minute: 78, penalty: true }],
    },
    {
      title: 'U-18 League Match (sample)', opponent: 'Coastal Rangers', venue: 'Rangers Ground', matchDate: new Date(now - 16 * DAY), category: 'AGE_16_18', isHome: false,
      status: 'FINISHED', ourScore: 2, theirScore: 2, motmStudentId: sid['parent.ending'],
      summary: 'Came from 2–0 down to earn a point away from home.',
      goals: [{ studentId: sid['parent.ending'], name: 'Meera Joseph', minute: 61 }, { studentId: sid['parent.ending'], name: 'Meera Joseph', minute: 88 }],
    },
    { title: 'Senior Friendly (sample)', opponent: 'Veterans XI', venue: 'Academy Ground', matchDate: new Date(now - 23 * DAY), category: 'AGE_19_PLUS', status: 'FINISHED', ourScore: 0, theirScore: 1, summary: 'Tight game decided by a first-half header.' },
    { title: 'U-12 Festival (sample)', opponent: 'Multiple teams', venue: 'Academy Ground', matchDate: new Date(now - 30 * DAY), status: 'FINISHED', ourScore: 4, theirScore: 0, goals: [{ studentId: sid['parent.expired'], name: 'Neha Rao', minute: 8 }] },
  ];
  for (const { goals = [], ...m } of matches) {
    await p.match.create({ data: { ...m, goals: { create: goals.map((g, k) => ({ ...g, sortOrder: k })) } } });
  }
  // Placeholder albums and pictures (frontend/public/samples) until real photos are uploaded.
  const albums = [
    ['Training sessions (sample)', 'Drills, small-sided games and goalkeeping work.', [['training', 'Passing drill'], ['training-2', 'Agility ladder'], ['training-3', 'Small-sided game'], ['goalkeeper', 'Goalkeeper training'], ['goalkeeper-2', 'Safe hands']]],
    ['Match days (sample)', 'Fixtures, kick-offs and big moments.', [['matchday', 'Under the lights'], ['matchday-2', 'Golden hour kick-off'], ['matchday-3', 'Kick-off'], ['ball-2', 'Penalty spot'], ['ball', 'Ready to play']]],
    ['Team & celebrations (sample)', 'Squad spirit and silverware.', [['team', 'One squad'], ['team-2', 'Together'], ['trophy', 'Silverware'], ['trophy-2', 'Champions']]],
    ['Camps & events (sample)', 'Holiday camps and academy events.', [['camp', 'Summer camp'], ['camp-2', 'Camp break'], ['camp-3', 'Awards night']]],
  ];
  let photoCount = 0;
  for (const [k, [title, description, photos]] of albums.entries()) {
    const album = await p.galleryAlbum.create({ data: { title, description, sortOrder: k } });
    for (const [j, [file, caption]] of photos.entries()) {
      await p.galleryItem.create({ data: { albumId: album.id, title: caption, imageUrl: `/samples/${file}.svg`, createdByRole: 'SUPERADMIN', createdAt: new Date(now - (100 - j) * 60000) } });
      photoCount++;
    }
  }
  console.log(`created ${staff.length} staff + ${players.length} parent accounts 6 sample matches (4 with results) and ${albums.length} sample albums with ${photoCount} photos. Password for all: ${PASSWORD}`);
}

(process.argv[2] === 'clean' ? clean() : seed()).catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => p.$disconnect());
