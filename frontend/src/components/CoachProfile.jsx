import React, { useEffect, useState } from 'react';
import { Check, Loader2, Trash2, Upload } from 'lucide-react';
import { coach } from '../lib/api';
import { shrinkImage } from '../lib/image';
import { Field } from './form';

const MAX_BIO = 1200;

/** Photo, name and description: used by coaches for themselves and by the Super Admin for anyone. */
export function CoachFields({ f, put, onError, children }) {
  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    onError('');
    try {
      put({ photo: await shrinkImage(file, { max: 900, limit: 290_000, tooLarge: 'That photo is too large. Try a smaller one.' }) });
    } catch (x) { onError(x.message); }
  }
  return (
    <>
      <div className="coach-photo-edit">
        {f.photo ? <img src={f.photo} alt="" /> : <span aria-hidden="true">{f.name.trim()[0] || '?'}</span>}
        <div className="admin-actions">
          <label className="btn btn-line file-btn"><Upload size={16} /> {f.photo ? 'Replace photo' : 'Add photo'}<input type="file" accept="image/*" onChange={pick} /></label>
          {f.photo && <button type="button" className="btn btn-line" onClick={() => put({ photo: '' })}><Trash2 size={16} /> Remove</button>}
        </div>
      </div>
      <Field label="Name"><input value={f.name} onChange={(e) => put({ name: e.target.value })} maxLength={80} required /></Field>
      {children}
      <Field label="Description" hint={`Playing and coaching background, licences, what drives you. ${f.bio.length}/${MAX_BIO}`}>
        <textarea rows={6} value={f.bio} onChange={(e) => put({ bio: e.target.value })} maxLength={MAX_BIO} />
      </Field>
    </>
  );
}

/** "My coach profile" on a coach's own dashboard. */
export default function MyCoachProfile() {
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [saved, setSaved] = useState(false);
  useEffect(() => { coach.profile().then(setF, (e) => setErr(e.message)); }, []);

  async function save(e) {
    e.preventDefault();
    setBusy(true); setErr(''); setSaved(false);
    try {
      setF(await coach.saveProfile({ name: f.name, bio: f.bio, photo: f.photo }));
      setSaved(true);
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  }

  return (
    <form className="admin-card coach-profile-form" onSubmit={save}>
      <h2 className="admin-card-title">My profile on the Coaches page</h2>
      {f && (
        <>
          <p className="muted small">
            {f.visible ? 'Everyone who visits the website can see this.' : 'The admin has hidden your profile from the website. You can still edit it.'} Shown as <b>{f.title}</b>; only the admin can change that.
          </p>
          <CoachFields f={f} put={(patch) => { setF((x) => ({ ...x, ...patch })); setSaved(false); }} onError={setErr} />
        </>
      )}
      {err && <div className="form-error" role="alert">{err}</div>}
      {f && <button className="btn btn-gold" disabled={busy}>{busy ? <Loader2 className="spin" size={16} /> : <Check size={16} />} Save profile</button>}
      {saved && <p className="gold" role="status">{f.visible ? 'Saved. It’s on the Coaches page now.' : 'Saved.'}</p>}
    </form>
  );
}
