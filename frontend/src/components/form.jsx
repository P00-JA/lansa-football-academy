import React, { useState } from 'react';
import { Check, Eye, EyeOff } from 'lucide-react';
import { SQUAD_BY_CATEGORY, ageFromDob, categoryForAge } from '../data';

const today = () => new Date().toLocaleDateString('en-CA');

export function Field({ label, hint, error, children }) {
  return (
    <label className={`field ${error ? 'has-error' : ''}`}>
      <span className="field-label">{label}</span>
      {children}
      {error ? <span className="field-error">{error}</span> : hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export function CheckField({ checked, onChange, children, error }) {
  return (
    <label className={`check ${error ? 'has-error' : ''}`}>
      <input type="checkbox" checked={checked} onChange={onChange} />
      <span className="check-box" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>
      <span>{children}{error && <span className="field-error"> {error}</span>}</span>
    </label>
  );
}

export const EMPTY_PLAYER = {
  playerName: '', dateOfBirth: '', guardianName: '', phone: '', email: '', medicalNotes: '', password: '', consent: false, photoConsent: false,
};

/** Checks the enrolment details. Returns { field: message } for anything wrong. */
export function checkPlayer(f, { password = false } = {}) {
  const e = {};
  const age = f.dateOfBirth ? ageFromDob(f.dateOfBirth) : null;
  if (f.playerName.trim().length < 2) e.playerName = 'Enter the player’s full name';
  if (!f.dateOfBirth) e.dateOfBirth = 'Enter a date of birth';
  else if (age == null || age > 90 || f.dateOfBirth > today()) e.dateOfBirth = 'Enter a valid date of birth';
  else if (age < 4) e.dateOfBirth = 'Players must be at least 4 years old';
  if (!/^\+?[0-9\s()-]{8,18}$/.test(f.phone.trim())) e.phone = 'Enter a valid phone number';
  if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = 'Enter a valid email address';
  if (password && f.password.length < 8) e.password = 'Use at least 8 characters';
  if (!f.consent) e.consent = 'Required';
  return e;
}

/** The part of the enrolment details the server expects. */
export function playerPayload(f) {
  return {
    playerName: f.playerName, dateOfBirth: f.dateOfBirth, phone: f.phone, email: f.email,
    guardianName: f.guardianName.trim() || undefined, medicalNotes: f.medicalNotes.trim() || undefined,
    consent: f.consent, photoConsent: f.photoConsent,
  };
}

/** Enrolment details, filled in by the family (with a password) or by the admin on their behalf. */
export function PlayerFields({ f, setF, errors, setErrors, byAdmin = false }) {
  const [showPw, setShowPw] = useState(false);
  const set = (k) => (e) => {
    setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
    setErrors({ ...errors, [k]: undefined });
  };
  const category = f.dateOfBirth ? categoryForAge(ageFromDob(f.dateOfBirth)) : null;
  return (
    <>
      <Field label="Player’s full name" error={errors.playerName}>
        <input value={f.playerName} onChange={set('playerName')} autoComplete="off" maxLength={80} />
      </Field>
      <Field label="Date of birth" error={errors.dateOfBirth}>
        <input type="date" value={f.dateOfBirth} onChange={set('dateOfBirth')} max={today()} />
      </Field>
      {category && !errors.dateOfBirth && <div className="squad-chip">Squad: <b>{SQUAD_BY_CATEGORY[category]}</b></div>}
      <Field label="Parent / guardian name" hint="Leave blank if the player is 18 or over and enrolling themselves.">
        <input value={f.guardianName} onChange={set('guardianName')} autoComplete="off" maxLength={80} />
      </Field>
      <Field label="Phone number" error={errors.phone}>
        <input type="tel" inputMode="tel" value={f.phone} onChange={set('phone')} autoComplete="off" placeholder="+91" />
      </Field>
      <Field label="Email" hint="Used to log in. Each player needs their own email." error={errors.email}>
        <input type="email" inputMode="email" value={f.email} onChange={set('email')} autoComplete="off" autoCapitalize="none" />
      </Field>
      {!byAdmin && (
        <Field label="Create a password" hint="At least 8 characters." error={errors.password}>
          <span className="pw">
            <input type={showPw ? 'text' : 'password'} value={f.password} onChange={set('password')} autoComplete="new-password" />
            <button type="button" onClick={() => setShowPw(!showPw)} aria-label={showPw ? 'Hide password' : 'Show password'}>
              {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </span>
        </Field>
      )}
      <Field label="Medical notes (optional)" hint="Allergies, asthma, injuries — anything coaches should know.">
        <textarea rows={3} value={f.medicalNotes} onChange={set('medicalNotes')} maxLength={500} />
      </Field>
      <div className="checks">
        <CheckField checked={f.consent} onChange={set('consent')} error={errors.consent}>
          {byAdmin
            ? 'The parent or guardian (or the player, aged 18+) has agreed to the academy storing these details.'
            : 'I’m the player’s parent or guardian (or the player, aged 18+), and I agree to Lansa Football Academy storing these details to run the player’s membership.'}
          {!byAdmin && <> <a className="gold" href="/privacy" target="_blank" rel="noreferrer">How we use them</a></>}
        </CheckField>
        <CheckField checked={f.photoConsent} onChange={set('photoConsent')}>
          {byAdmin ? 'They allow photos and videos of the player to be posted.' : 'The academy may post photos and videos of the player on its website and social media.'} <span className="muted">(Optional)</span>
        </CheckField>
      </div>
    </>
  );
}
