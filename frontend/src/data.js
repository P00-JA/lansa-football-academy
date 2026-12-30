export const NAV = [
  ['Home', '/'],
  ['About', '/about'],
  ['Registration', '/registration'],
  ['Matches', '/matches'],
  ['Gallery', '/gallery'],
  ['Coaches', '/coaches'],
  ['Career', '/career'],
];

export const AGE_GROUPS = [
  { range: '4–9', label: 'Foundation', text: 'First touches, coordination and a love for the ball.' },
  { range: '10–15', label: 'Development', text: 'Technique, positional understanding and team play.' },
  { range: '16–18', label: 'Performance', text: 'Match intensity, fitness and competitive exposure.' },
  { range: '19+', label: 'Senior', text: 'Structured training for adult players who want more.' },
];

// Membership plans are managed by the Super Admin and loaded from the server — see lib/plans.js.

export const formatPrice = (n) => (n === 0 ? 'Free' : `₹${n.toLocaleString('en-IN')}`);

export const SQUAD_BY_CATEGORY = {
  AGE_4_9: 'Foundation · 4–9',
  AGE_10_15: 'Development · 10–15',
  AGE_16_18: 'Performance · 16–18',
  AGE_19_PLUS: 'Senior · 19+',
};

/** Same age rules as the backend: whole years on today's date. */
export function ageFromDob(dob) {
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return null;
  const t = new Date();
  let age = t.getFullYear() - d.getFullYear();
  const m = t.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && t.getDate() < d.getDate())) age--;
  return age;
}
export function categoryForAge(age) {
  if (age == null || age < 4) return null;
  if (age <= 9) return 'AGE_4_9';
  if (age <= 15) return 'AGE_10_15';
  if (age <= 18) return 'AGE_16_18';
  return 'AGE_19_PLUS';
}

export const PILLARS = [
  ['Technical training', 'Ball mastery, passing, finishing — the fundamentals, repeated until they are instinct.'],
  ['Fitness', 'Age-appropriate conditioning so players last the full ninety.'],
  ['Teamwork', 'Shape, communication and playing for the shirt next to you.'],
  ['Match performance', 'Real fixtures, reviewed and marked by coaches.'],
  ['Coach feedback', 'Written reviews in every player profile, so progress is visible.'],
];

export const ACADEMY = {
  phone: '+919020404143',
  phoneDisplay: '090204 04143',
  whatsapp: 'https://wa.me/919020404143',
  // Leave email / youtube empty to hide those links.
  email: 'lansafootballacademy@gmail.com',
  instagram: 'https://www.instagram.com/lansa_football_academy/',
  youtube: '',
};
