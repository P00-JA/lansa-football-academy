import { useSyncExternalStore } from 'react';
import { ACADEMY as DEFAULTS } from '../data';
import { fetchSettings } from './api';

// Contact details set by the admin (Admin > Settings). data.js holds the defaults until the server answers,
// and the last known details are kept in the browser so returning visitors don't see them change.
const KEY = 'lansa_academy';
const listeners = new Set();

export const waLink = (phone) => `https://wa.me/${String(phone || '').replace(/\D/g, '')}`;
const display = (p) => (/^\+91\d{10}$/.test(p) ? `+91 ${p.slice(3, 8)} ${p.slice(8)}` : p);

function build(s) {
  const phone = s?.phone || DEFAULTS.phone;
  return {
    ...DEFAULTS,
    phone,
    phoneDisplay: s?.phone ? display(s.phone) : DEFAULTS.phoneDisplay,
    whatsapp: s?.phone || s?.whatsapp ? waLink(s.whatsapp || phone) : DEFAULTS.whatsapp,
    instagram: s?.instagram ?? DEFAULTS.instagram, // '' = removed by the admin
  };
}

function cached() {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; }
}
let current = build(cached());

export function applySettings({ phone, whatsapp, instagram }) {
  const s = { phone, whatsapp, instagram };
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private browsing */ }
  current = build(s);
  listeners.forEach((l) => l());
}

let started = false;
function subscribe(l) {
  listeners.add(l);
  if (!started) { started = true; fetchSettings().then(applySettings).catch(() => { started = false; }); }
  return () => listeners.delete(l);
}

export const useAcademy = () => useSyncExternalStore(subscribe, () => current);
