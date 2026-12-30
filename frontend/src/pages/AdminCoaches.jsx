import React, { useState } from 'react';
import { Check, Eye, EyeOff, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { admin } from '../lib/api';
import { Field } from '../components/form';
import { CoachFields } from '../components/CoachProfile';
import { Loading, Status, useLoad } from '../components/admin';

const EMPTY = { name: '', title: '', bio: '', photo: '', visible: true, sortOrder: 0, userId: '' };
const fromProfile = (c) => ({
  name: c.name, title: c.title || '', bio: c.bio, photo: c.photo || '', visible: c.visible, sortOrder: c.sortOrder, userId: c.userId || '',
});
const toBody = (f) => ({ ...f, sortOrder: Number(f.sortOrder) || 0, userId: f.userId || undefined });

function ProfileForm({ profile, staff, onSaved, onCancel }) {
  const [f, setF] = useState(profile ? fromProfile(profile) : EMPTY);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const put = (patch) => setF((x) => ({ ...x, ...patch }));

  async function save(e) {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      await (profile ? admin.updateCoach(profile.id, toBody(f)) : admin.createCoach(toBody(f)));
      onSaved();
    } catch (x) { setErr(x.message); setBusy(false); }
  }

  return (
    <form className="admin-panel" onSubmit={save}>
      <CoachFields f={f} put={put} onError={setErr}>
        <Field label="Title" hint="For example Head Coach or Goalkeeping Coach. Blank uses their staff role."><input value={f.title} onChange={(e) => put({ title: e.target.value })} maxLength={60} /></Field>
      </CoachFields>
      <Field label="Login that can edit this profile" hint="Link their staff account so they can update it themselves.">
        <select value={f.userId} onChange={(e) => put({ userId: e.target.value })}>
          <option value="">No login: only the admin edits it</option>
          {profile?.user && <option value={profile.userId}>{profile.user.email}</option>}
          {staff.map((u) => <option key={u.id} value={u.id}>{u.name ? `${u.name} · ${u.email}` : u.email}</option>)}
        </select>
      </Field>
      <Field label="Order on the page" hint="Lowest number comes first."><input type="number" min="0" max="999" value={f.sortOrder} onChange={(e) => put({ sortOrder: e.target.value })} /></Field>
      {err && <div className="form-error" role="alert">{err}</div>}
      <div className="admin-panel-actions">
        <button type="button" className="btn btn-line" onClick={onCancel}>Cancel</button>
        <button className="btn btn-gold" disabled={busy}>{busy ? <Loader2 className="spin" size={16} /> : <Check size={16} />} Save</button>
      </div>
    </form>
  );
}

/** Who appears on the public Coaches page. Accounts and passwords are under Staff. */
export default function CoachesTab() {
  const state = useLoad(() => admin.coaches());
  const [editing, setEditing] = useState(null); // profile id, or 'new'
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const { profiles, unlinkedStaff = [] } = state.data || {};
  const saved = () => { setEditing(null); state.reload(); };

  async function act(id, fn) {
    setBusy(id); setErr('');
    try { await fn(); setRemoving(null); state.reload(); } catch (e) { setErr(e.message); } finally { setBusy(''); }
  }

  return (
    <>
      {err && <div className="form-error" role="alert">{err}</div>}
      {editing === 'new'
        ? <ProfileForm staff={unlinkedStaff} onSaved={saved} onCancel={() => setEditing(null)} />
        : <button className="btn btn-gold btn-block admin-add" onClick={() => setEditing('new')}><Plus size={18} /> Add a coach to the website</button>}
      <Loading state={{ ...state, data: profiles }} empty="No coaches on the website yet. Add one here, or ask your coaches to fill in “My website profile” in Coach tools.">
        <ul className="admin-list">
          {profiles?.map((c) => (
            <li key={c.id} className={`admin-card ${c.visible ? '' : 'is-off'}`}>
              {editing === c.id ? <ProfileForm profile={c} staff={unlinkedStaff} onSaved={saved} onCancel={() => setEditing(null)} /> : (
                <>
                  <div className="admin-card-head">
                    <div className="coach-row">
                      {c.photo ? <img src={c.photo} alt="" /> : <span aria-hidden="true">{c.name[0]}</span>}
                      <div><b className="admin-card-title">{c.name}</b><span className="muted">{c.title || c.defaultTitle}{c.user ? ` · ${c.user.email}` : ''}</span></div>
                    </div>
                    {c.user && !c.user.active ? <Status>Deactivated</Status> : <Status tone={c.visible ? 'ok' : 'muted'}>{c.visible ? 'On website' : 'Hidden'}</Status>}
                  </div>
                  <p className="muted small coach-bio">{c.bio || 'No description yet.'}</p>
                  {removing === c.id ? (
                    <div className="admin-actions">
                      <span className="small">Delete this profile and photo? This can’t be undone.</span>
                      <button className="btn btn-line" onClick={() => setRemoving(null)}>Keep</button>
                      <button className="btn btn-gold" disabled={busy === c.id} onClick={() => act(c.id, () => admin.removeCoach(c.id))}>Delete</button>
                    </div>
                  ) : (
                    <div className="admin-actions">
                      <button className="btn btn-line" onClick={() => setEditing(c.id)}><Pencil size={16} /> Edit</button>
                      <button className="btn btn-line" disabled={busy === c.id} onClick={() => act(c.id, () => admin.updateCoach(c.id, toBody({ ...fromProfile(c), visible: !c.visible })))}>
                        {c.visible ? <><EyeOff size={16} /> Hide</> : <><Eye size={16} /> Show</>}
                      </button>
                      <button className="btn btn-line" onClick={() => setRemoving(c.id)}><Trash2 size={16} /> Delete</button>
                    </div>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      </Loading>
    </>
  );
}
