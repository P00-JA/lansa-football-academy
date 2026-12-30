import React, { useEffect, useState } from 'react';
import { Check, Loader2, Trash2, Upload } from 'lucide-react';
import { admin } from '../lib/api';
import { applySettings, useAcademy } from '../lib/academy';
import { SQUAD_BY_CATEGORY } from '../data';
import { Field } from '../components/form';
import { useLoad } from '../components/admin';
import { UpiQr } from '../components/PayUpi';

const GROUPS = [
  ['waGroup4to9', SQUAD_BY_CATEGORY.AGE_4_9], ['waGroup10to15', SQUAD_BY_CATEGORY.AGE_10_15],
  ['waGroup16to18', SQUAD_BY_CATEGORY.AGE_16_18], ['waGroup19plus', SQUAD_BY_CATEGORY.AGE_19_PLUS],
];
const MAX_QR = 390_000;

/** Shrinks the chosen picture so it is quick to load and small enough to keep in the database. */
async function readQr(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => { throw new Error('That file isn’t a picture we can read. Try a PNG or JPG.'); });
    const scale = Math.min(1, 800 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    for (const out of [c.toDataURL('image/png'), c.toDataURL('image/jpeg', 0.9), c.toDataURL('image/jpeg', 0.7)]) {
      if (out.length <= MAX_QR) return out;
    }
    throw new Error('That picture is too large. Crop it to just the QR code and try again.');
  } finally { URL.revokeObjectURL(url); }
}

export default function SettingsTab() {
  const academy = useAcademy();
  const state = useLoad(() => admin.settings());
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!state.data) return;
    const { updatedAt, ...d } = state.data;
    // Until the admin saves once, show the details the website is already using.
    setF({ ...d, phone: d.phone ?? academy.phone, whatsapp: d.whatsapp ?? '', instagram: d.instagram ?? academy.instagram });
  }, [state.data]);

  if (state.error) return <div className="form-error" role="alert">{state.error}</div>;
  if (!f) return <p className="muted dash-loading"><Loader2 className="spin" size={18} /> Loading…</p>;

  const put = (patch) => { setF((x) => ({ ...x, ...patch })); setSaved(false); };
  const set = (k) => (e) => put({ [k]: e.target.value });

  async function pickQr(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErr('');
    try { put({ upiQr: await readQr(file) }); } catch (x) { setErr(x.message); }
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true); setErr(''); setSaved(false);
    try {
      const { updatedAt, ...d } = await admin.saveSettings(f);
      setF(d); applySettings(d); setSaved(true);
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  }

  return (
    <form className="settings" onSubmit={save} noValidate>
      <section className="admin-card">
        <b className="admin-card-title">Contact details</b>
        <p className="muted small">Shown to everyone on the website.</p>
        <Field label="Phone number for enquiries"><input type="tel" value={f.phone} onChange={set('phone')} placeholder="+91" /></Field>
        <Field label="WhatsApp number" hint="Leave blank to use the phone number."><input type="tel" value={f.whatsapp} onChange={set('whatsapp')} placeholder="+91" /></Field>
        <Field label="Instagram" hint="Paste the profile link or type the username. Leave blank to hide it."><input value={f.instagram} onChange={set('instagram')} autoCapitalize="none" /></Field>
      </section>

      <section className="admin-card">
        <b className="admin-card-title">WhatsApp groups</b>
        <p className="muted small">Each player sees only their own squad’s link, and only after they’re enrolled. In WhatsApp: open the group → Invite via link → Copy link.</p>
        {GROUPS.map(([k, label]) => (
          <Field key={k} label={label}><input type="url" value={f[k]} onChange={set(k)} placeholder="https://chat.whatsapp.com/…" autoCapitalize="none" /></Field>
        ))}
      </section>

      <section className="admin-card">
        <b className="admin-card-title">UPI payments</b>
        <p className="muted small">Shown to enrolled members with a fee to pay. Add a UPI ID, a QR picture, or both.</p>
        <Field label="UPI ID" hint="We make a QR code from this with the exact fee filled in."><input value={f.upiId} onChange={set('upiId')} placeholder="name@bank" autoCapitalize="none" autoCorrect="off" spellCheck={false} /></Field>
        <Field label="Account name" hint="The name members see in their UPI app, so they know it’s you."><input value={f.upiName} onChange={set('upiName')} maxLength={80} /></Field>
        <div className="field">
          <span className="field-label">Your own QR picture (optional)</span>
          <span className="field-hint">If you upload one it’s shown instead, and members type the amount themselves.</span>
          <div className="admin-actions">
            <label className="btn btn-line file-btn"><Upload size={16} /> {f.upiQr ? 'Replace picture' : 'Upload picture'}<input type="file" accept="image/*" onChange={pickQr} /></label>
            {f.upiQr && <button type="button" className="btn btn-line" onClick={() => put({ upiQr: '' })}><Trash2 size={16} /> Remove</button>}
          </div>
        </div>
        {(f.upiQr || /^\S+@\S+$/.test(f.upiId)) && (
          <div>
            <span className="field-label">Preview: scan it to check it’s your account</span>
            <UpiQr upi={{ id: f.upiId, name: f.upiName || 'Lansa Football Academy', qr: f.upiQr }} />
          </div>
        )}
      </section>

      {err && <div className="form-error" role="alert">{err}</div>}
      <button className="btn btn-gold btn-lg" disabled={busy}>{busy ? <Loader2 className="spin" size={18} /> : <Check size={18} />} Save settings</button>
      {saved && <p className="gold" role="status">Saved. The website is updated.</p>}
    </form>
  );
}
