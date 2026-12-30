import React, { useState } from 'react';
import { ArrowUp, Camera, CameraOff, Check, HeartPulse, KeyRound, Loader2, LogOut, MessageCircle, Pencil, Phone, RotateCcw, Search, Trash2 } from 'lucide-react';
import { admin } from '../lib/api';
import { formatDate } from '../lib/plans';
import { SQUAD_BY_CATEGORY, ageFromDob, categoryForAge, formatPrice } from '../data';
import { CheckField, Field, checkPlayer } from '../components/form';
import { Loading, Status, TempPassword, todayISO, useLoad, waLink } from '../components/admin';

const STATUS = {
  active: ['Active', 'ok'], upcoming: ['Starts soon', 'ok'], pending: ['Awaiting confirmation', 'warn'], expired: ['Plan ended', 'warn'], none: ['No plan', 'muted'],
};

function EditForm({ p, onSaved, onCancel }) {
  const [f, setF] = useState({
    name: p.name, dateOfBirth: p.dateOfBirth?.slice(0, 10) || '', ageCategory: p.ageCategory, guardianName: p.guardianName || '',
    phone: p.phone || '', email: p.user?.email || '', medicalNotes: p.medicalNotes || '', photoConsent: p.photoConsent,
  });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const put = (patch) => { setF((x) => ({ ...x, ...patch })); setErrors({}); };
  const byAge = f.dateOfBirth ? categoryForAge(ageFromDob(f.dateOfBirth)) : null;

  async function save(e) {
    e.preventDefault();
    const found = checkPlayer({ ...f, playerName: f.name, consent: true });
    if (!f.dateOfBirth && !p.dateOfBirth) delete found.dateOfBirth; // older records may not have one
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true); setErr('');
    try { await admin.updatePlayer(p.id, { ...f, dateOfBirth: f.dateOfBirth || undefined }); onSaved(); }
    catch (x) { setErr(x.message); setBusy(false); }
  }

  return (
    <form className="admin-panel" onSubmit={save} noValidate>
      <Field label="Player’s full name" error={errors.playerName}><input value={f.name} onChange={(e) => put({ name: e.target.value })} maxLength={80} /></Field>
      <Field label="Date of birth" error={errors.dateOfBirth}><input type="date" value={f.dateOfBirth} max={todayISO()} onChange={(e) => put({ dateOfBirth: e.target.value })} /></Field>
      <Field label="Squad" hint={byAge && byAge !== f.ageCategory ? `By age this player belongs in ${SQUAD_BY_CATEGORY[byAge]}.` : undefined}>
        <select value={f.ageCategory} onChange={(e) => put({ ageCategory: e.target.value })}>
          {Object.entries(SQUAD_BY_CATEGORY).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </Field>
      <Field label="Parent / guardian name"><input value={f.guardianName} onChange={(e) => put({ guardianName: e.target.value })} maxLength={80} /></Field>
      <Field label="Phone number" error={errors.phone}><input type="tel" value={f.phone} onChange={(e) => put({ phone: e.target.value })} placeholder="+91" /></Field>
      <Field label="Email" hint="They log in with this, so tell them if you change it." error={errors.email}><input type="email" value={f.email} onChange={(e) => put({ email: e.target.value })} autoCapitalize="none" /></Field>
      <Field label="Medical notes"><textarea rows={3} value={f.medicalNotes} onChange={(e) => put({ medicalNotes: e.target.value })} maxLength={500} /></Field>
      <CheckField checked={f.photoConsent} onChange={(e) => put({ photoConsent: e.target.checked })}>The family allows photos and videos of the player to be posted.</CheckField>
      {err && <div className="form-error" role="alert">{err}</div>}
      <div className="admin-panel-actions">
        <button type="button" className="btn btn-line" onClick={onCancel}>Cancel</button>
        <button className="btn btn-gold" disabled={busy}>{busy ? <Loader2 className="spin" size={16} /> : <Check size={16} />} Save</button>
      </div>
    </form>
  );
}

function LeaveForm({ p, busy, onLeave, onCancel }) {
  const [cancelFees, setCancelFees] = useState(false);
  return (
    <div className="admin-panel">
      <b>Mark {p.name} as left?</b>
      <p className="muted small">Their login is closed and coaches no longer see them. Attendance, reviews and payments are kept, and you can bring them back at any time. Remove them from the squad’s WhatsApp group yourself.</p>
      {p.unpaid > 0 && <CheckField checked={cancelFees} onChange={(e) => setCancelFees(e.target.checked)}>Also cancel the {formatPrice(p.unpaid)} they haven’t paid. Leave this off if they still owe it.</CheckField>}
      <div className="admin-panel-actions">
        <button type="button" className="btn btn-line" onClick={onCancel}>Cancel</button>
        <button type="button" className="btn btn-gold" disabled={busy} onClick={() => onLeave(cancelFees)}>Mark as left</button>
      </div>
    </div>
  );
}

function EraseForm({ p, busy, onErase, onCancel }) {
  const [name, setName] = useState('');
  return (
    <form className="admin-panel" onSubmit={(e) => { e.preventDefault(); onErase(name); }}>
      <b>Delete {p.name} for good?</b>
      <p className="muted small">This removes their login, contact details, medical notes, attendance, marks, feedback and enquiry, and takes their name off scorecards. Paid fees stay in your accounts without a name. Unpaid fees are removed. This can’t be undone.</p>
      <Field label={`Type “${p.name}” to confirm`}><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" /></Field>
      <div className="admin-panel-actions">
        <button type="button" className="btn btn-line" onClick={onCancel}>Cancel</button>
        <button className="btn btn-gold" disabled={busy || name.trim().toLowerCase() !== p.name.trim().toLowerCase()}>Delete for good</button>
      </div>
    </form>
  );
}

function PlayerCard({ p, onChanged }) {
  const [mode, setMode] = useState(null); // 'edit' | 'leave' | 'erase'
  const [secret, setSecret] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const r = p.registration;
  const [label, tone] = STATUS[p.status];

  async function act(fn, done) {
    setBusy(true); setErr('');
    try { const x = await fn(); if (done) done(x); else onChanged(); } catch (e) { setErr(e.message); }
    setBusy(false);
  }

  if (mode === 'edit') return <li className="admin-card"><EditForm p={p} onCancel={() => setMode(null)} onSaved={() => { setMode(null); onChanged(); }} /></li>;
  return (
    <li className="admin-card">
      <div className="admin-card-head">
        <div>
          <b className="admin-card-title">{p.name}</b>
          <span className="muted">{SQUAD_BY_CATEGORY[p.ageCategory]}{p.age != null && ` · ${p.age} yrs`}</span>
        </div>
        {p.leftAt ? <Status>Left {formatDate(p.leftAt)}</Status>
          : <Status tone={tone}>{label}</Status>}
      </div>

      {p.moveUpTo && (
        <div className="admin-panel">
          <p><ArrowUp size={16} /> {p.name} is {p.age} now. Move up to <b>{SQUAD_BY_CATEGORY[p.moveUpTo]}</b>?</p>
          <div className="admin-actions">
            <button className="btn btn-gold" disabled={busy} onClick={() => act(() => admin.movePlayerUp(p.id, true), () => onChanged({ moved: p }))}><Check size={16} /> Move up</button>
            <button className="btn btn-line" disabled={busy} onClick={() => act(() => admin.movePlayerUp(p.id, false))}>Keep in this squad</button>
          </div>
        </div>
      )}

      <dl className="admin-facts">
        {r && <div><dt>Plan</dt><dd>{r.plan}{r.confirmed && ` · ${formatDate(r.startsAt)} – ${formatDate(r.endsAt)}`}</dd></div>}
        {p.renewal && <div><dt>Renewal</dt><dd>{p.renewal} · waiting for payment or confirmation</dd></div>}
        {p.unpaid > 0 && <div><dt>Unpaid</dt><dd>{formatPrice(p.unpaid)}</dd></div>}
        <div><dt>Contact</dt><dd>{p.guardianName ? `${p.guardianName} (parent)` : 'Player'}{p.phone ? ` · ${p.phone}` : ''}</dd></div>
        {p.user && <div><dt>Logs in with</dt><dd>{p.user.email}{p.user.phoneLogin ? ' or phone' : ''}</dd></div>}
      </dl>
      {p.medicalNotes && <p className="admin-note"><HeartPulse size={16} /> {p.medicalNotes}</p>}
      <p className="admin-consent">{p.photoConsent ? <><Camera size={14} /> Photos allowed</> : <><CameraOff size={14} /> No photos</>}</p>

      {secret && <TempPassword email={p.user.email} password={secret} who="the family" onClose={() => setSecret(null)} />}
      {err && <div className="form-error" role="alert">{err}</div>}
      {mode === 'erase' ? <EraseForm p={p} busy={busy} onCancel={() => setMode(null)} onErase={(name) => act(() => admin.erasePlayer(p.id, name), (x) => onChanged({ erased: { ...x, name: p.name } }))} />
        : mode === 'leave' ? <LeaveForm p={p} busy={busy} onCancel={() => setMode(null)} onLeave={(cancelFees) => act(() => admin.playerLeft(p.id, cancelFees))} /> : (
        <div className="admin-actions">
          {p.phone && <a className="btn btn-line" href={`tel:${p.phone}`}><Phone size={16} /> Call</a>}
          {p.phone && <a className="btn btn-line" href={waLink(p.phone)} target="_blank" rel="noreferrer"><MessageCircle size={16} /> WhatsApp</a>}
          {p.leftAt
            ? (
              <>
                <button className="btn btn-gold" disabled={busy} onClick={() => act(() => admin.playerRejoined(p.id))}><RotateCcw size={16} /> Bring back</button>
                <button className="btn btn-line" onClick={() => setMode('erase')}><Trash2 size={16} /> Delete for good</button>
              </>
            )
            : (
              <>
                <button className="btn btn-line" onClick={() => setMode('edit')}><Pencil size={16} /> Edit</button>
                {p.user && <button className="btn btn-line" disabled={busy} onClick={() => act(() => admin.resetPlayerPassword(p.user.id), (x) => setSecret(x.temporaryPassword))}><KeyRound size={16} /> Reset password</button>}
                <button className="btn btn-line" onClick={() => setMode('leave')}><LogOut size={16} /> Mark as left</button>
              </>
            )}
        </div>
      )}
    </li>
  );
}

/** Everyone enrolled (or, with `left`, everyone who has gone). Players due to move up come first. */
export default function PlayersList({ left = false, onChanged }) {
  const state = useLoad(() => admin.players(left), [left]);
  const [q, setQ] = useState('');
  const [moved, setMoved] = useState(null);
  const [erased, setErased] = useState(null);
  const find = q.trim().toLowerCase();
  const digits = find.replace(/\D/g, '');
  const rows = (state.data || [])
    .filter((p) => !find || p.name.toLowerCase().includes(find) || p.guardianName?.toLowerCase().includes(find) || (digits.length > 3 && p.phone?.includes(digits)))
    .sort((a, b) => !!b.moveUpTo - !!a.moveUpTo);
  const text = moved && `Hi! ${moved.name} has moved up to the ${SQUAD_BY_CATEGORY[moved.moveUpTo]} squad. Please log in to the academy website and tap "Squad WhatsApp group" to join the new group.`;

  return (
    <>
      {erased && (
        <div className="temp-pw" role="status">
          <b>{erased.name} has been deleted</b>
          <p className="muted small">{erased.keptPayments ? `${erased.keptPayments} paid fee${erased.keptPayments === 1 ? ' is' : 's are'} kept without a name. ` : ''}The website can’t find these for you, so check them yourself: gallery photos and captions, match reports that mention them, emails, and WhatsApp chats and groups.</p>
          <button className="btn btn-line" onClick={() => setErased(null)}>Done</button>
        </div>
      )}
      {moved && (
        <div className="temp-pw" role="status">
          <b>{moved.name} is now in {SQUAD_BY_CATEGORY[moved.moveUpTo]}</b>
          <p className="muted small">Their dashboard shows the new squad’s WhatsApp group. Remove them from the old group in WhatsApp. Leaderboard marks start fresh in the new squad.</p>
          <div className="admin-actions">
            {moved.phone && <a className="btn btn-gold" href={`${waLink(moved.phone)}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer"><MessageCircle size={16} /> Tell the family</a>}
            <button className="btn btn-line" onClick={() => setMoved(null)}>Done</button>
          </div>
        </div>
      )}
      <label className="search"><Search size={18} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, parent or phone" aria-label="Search players" /></label>
      <Loading state={state} empty={left ? 'Nobody has left.' : 'No players enrolled yet.'}>
        {rows.length === 0 ? <div className="admin-empty">No players match that search.</div> : (
          <ul className="admin-list">
            {rows.map((p) => <PlayerCard key={p.id} p={p} onChanged={(x) => { if (x?.moved) setMoved(x.moved); if (x?.erased) setErased(x.erased); state.reload(); onChanged(); }} />)}
          </ul>
        )}
      </Loading>
    </>
  );
}
