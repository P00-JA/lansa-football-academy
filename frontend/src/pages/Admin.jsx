import React, { useState } from 'react';
import { Navigate, useNavigate, Link } from 'react-router-dom';
import {
  Inbox, Wallet, Tags, UserCog, Phone, MessageCircle, Check, Loader2, Plus, KeyRound, HeartPulse, Camera, CameraOff, Pencil, PhoneIncoming, Settings, IdCard, RotateCcw, X,
} from 'lucide-react';
import { admin, getUser } from '../lib/api';
import { loadPlans, formatDuration, formatDate } from '../lib/plans';
import { SQUAD_BY_CATEGORY, formatPrice } from '../data';
import { Loading, Segmented, Status, TempPassword, todayISO, useLoad, waLink } from '../components/admin';
import EnquiriesTab from './AdminEnquiries';
import SettingsTab from './AdminSettings';
import CoachesTab from './AdminCoaches';
import PlayersList from './AdminPlayers';

const TABS = [
  ['enquiries', 'Enquiries', PhoneIncoming],
  ['inbox', 'Members', Inbox],
  ['fees', 'Fees', Wallet],
  ['plans', 'Plans', Tags],
  ['staff', 'Staff', UserCog],
  ['coaches', 'Coaches', IdCard],
  ['settings', 'Settings', Settings],
];
const METHODS = [['CASH', 'Cash'], ['UPI', 'UPI'], ['CARD', 'Card'], ['BANK', 'Bank transfer'], ['OTHER', 'Other']];
const METHOD_LABEL = { ...Object.fromEntries(METHODS), ONLINE: 'Online' };
const ROLE_LABEL = { SUPERADMIN: 'Super Admin', HEADCOACH: 'Head Coach', COACH: 'Coach' };
function PaymentFields({ value, onChange }) {
  return (
    <div className="pay-fields">
      <label className="field">
        <span className="field-label">Paid by</span>
        <select value={value.method} onChange={(e) => onChange({ ...value, method: e.target.value })}>
          {METHODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <label className="field">
        <span className="field-label">Reference <small className="muted">(optional)</small></span>
        <input value={value.reference} onChange={(e) => onChange({ ...value, reference: e.target.value })} placeholder="UPI ref / receipt no." maxLength={80} />
      </label>
    </div>
  );
}

// ---------------------------------------------------------------- Inbox

function ConfirmPanel({ reg, onDone, onCancel }) {
  const fee = reg.fees.find((f) => f.status === 'PENDING');
  const [startsAt, setStartsAt] = useState(todayISO());
  const [paid, setPaid] = useState(false);
  const [pay, setPay] = useState({ method: 'CASH', reference: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      await admin.confirm(reg.id, { startsAt, ...(paid ? { paid: true, method: pay.method, reference: pay.reference || undefined } : {}) });
      onDone();
    } catch (e) { setErr(e.message); setBusy(false); }
  }

  return (
    <form className="admin-panel" onSubmit={submit}>
      <label className="field">
        <span className="field-label">Membership starts</span>
        <input type="date" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} required />
      </label>
      {fee && (
        <>
          <label className="check">
            <input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} />
            <span className="check-box" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>
            <span>{formatPrice(fee.amount)} has been paid</span>
          </label>
          {paid && <PaymentFields value={pay} onChange={setPay} />}
        </>
      )}
      {err && <div className="form-error" role="alert">{err}</div>}
      <div className="admin-panel-actions">
        <button type="button" className="btn btn-line" onClick={onCancel}>Cancel</button>
        <button className="btn btn-gold" disabled={busy}>{busy ? <Loader2 className="spin" size={16} /> : <Check size={16} />} Confirm</button>
      </div>
    </form>
  );
}

function RegistrationCard({ r, onChanged }) {
  const [open, setOpen] = useState(false);
  const [secret, setSecret] = useState(null);
  const [err, setErr] = useState('');
  const resetPassword = () => {
    setErr('');
    admin.resetPlayerPassword(s.user.id).then((x) => setSecret(x.temporaryPassword), (e) => setErr(e.message));
  };
  const s = r.student;
  const fee = r.fees[0];
  const age = s.dateOfBirth ? Math.floor((Date.now() - new Date(s.dateOfBirth)) / (365.25 * 24 * 3600 * 1000)) : null;

  return (
    <li className="admin-card">
      <div className="admin-card-head">
        <div>
          <b className="admin-card-title">{s.name}</b>
          <span className="muted">{SQUAD_BY_CATEGORY[s.ageCategory]}{age != null && ` · ${age} yrs`}</span>
        </div>
        {r.confirmed ? <Status tone="ok">Confirmed</Status> : <Status tone="warn">New</Status>}
      </div>

      <dl className="admin-facts">
        <div><dt>Plan</dt><dd>{r.plan} · {formatPrice(r.amount)}</dd></div>
        <div><dt>Payment</dt><dd>
          {!fee ? 'Free' : fee.status === 'PAID'
            ? <Status tone="ok">Paid · {METHOD_LABEL[fee.method] || fee.method}</Status>
            : <Status tone="warn">Pending</Status>}
        </dd></div>
        {r.confirmed && <div><dt>Valid</dt><dd>{formatDate(r.startsAt)} – {formatDate(r.endsAt)}</dd></div>}
        <div><dt>Contact</dt><dd>{s.guardianName ? `${s.guardianName} (parent)` : 'Player'} · {s.user?.email}</dd></div>
        <div><dt>Signed up</dt><dd>{formatDate(r.createdAt)}</dd></div>
      </dl>

      {s.medicalNotes && <p className="admin-note"><HeartPulse size={16} /> {s.medicalNotes}</p>}
      <p className="admin-consent">{s.photoConsent ? <><Camera size={14} /> Photos allowed</> : <><CameraOff size={14} /> No photos</>}</p>

      {secret && <TempPassword email={s.user.email} password={secret} who="the family" onClose={() => setSecret(null)} />}
      {err && <div className="form-error" role="alert">{err}</div>}
      {open ? (
        <ConfirmPanel reg={r} onCancel={() => setOpen(false)} onDone={() => { setOpen(false); onChanged(); }} />
      ) : (
        <div className="admin-actions">
          {s.phone && <a className="btn btn-line" href={`tel:${s.phone}`}><Phone size={16} /> Call</a>}
          {s.phone && <a className="btn btn-line" href={waLink(s.phone)} target="_blank" rel="noreferrer"><MessageCircle size={16} /> WhatsApp</a>}
          {s.user && <button className="btn btn-line" onClick={resetPassword}><KeyRound size={16} /> Reset password</button>}
          {!r.confirmed && <button className="btn btn-gold" onClick={() => setOpen(true)}><Check size={16} /> Confirm</button>}
        </div>
      )}
    </li>
  );
}

function InboxTab({ onChanged }) {
  const [view, setView] = useState('players');
  return (
    <>
      <Segmented value={view} onChange={setView} options={[['players', 'Players'], ['pending', 'To confirm'], ['left', 'Left']]} />
      {view === 'pending' ? <PendingList onChanged={onChanged} /> : <PlayersList key={view} left={view === 'left'} onChanged={onChanged} />}
    </>
  );
}

/** New plans and renewals the admin hasn't confirmed yet. */
function PendingList({ onChanged }) {
  const state = useLoad(() => admin.registrations('pending'));
  return (
    <Loading state={state} empty="Nothing to confirm. 🎉">
      <ul className="admin-list">
        {state.data?.map((r) => <RegistrationCard key={r.id} r={r} onChanged={() => { state.reload(); onChanged(); }} />)}
      </ul>
    </Loading>
  );
}

// ---------------------------------------------------------------- Fees

function FeeRow({ f, onChanged }) {
  const [open, setOpen] = useState(false);
  const [ask, setAsk] = useState(null); // 'undo' | 'reject'
  const [pay, setPay] = useState(f.claimedRef ? { method: 'UPI', reference: f.claimedRef } : { method: 'CASH', reference: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function save(e) {
    e.preventDefault();
    setBusy(true); setErr('');
    try { await admin.markPaid(f.id, { method: pay.method, reference: pay.reference || undefined }); onChanged(); }
    catch (e) { setErr(e.message); setBusy(false); }
  }
  async function act(fn) {
    setBusy(true); setErr('');
    try { await fn(); setAsk(null); onChanged(); } catch (e) { setErr(e.message); }
    setBusy(false);
  }
  const chase = `Hi! We couldn't find your UPI payment of ${formatPrice(f.amount)} with reference ${f.claimRejectedRef}. Please check the number in your payment app and send it again from your dashboard on the academy website.`;

  return (
    <li className="admin-card">
      <div className="admin-card-head">
        <div>
          <b className="admin-card-title">{f.student.name} {f.student.leftAt && <Status>Left</Status>}</b>
          <span className="muted">{f.plan} · {formatDate(f.createdAt)}</span>
        </div>
        <b className="admin-amount">{formatPrice(f.amount)}</b>
      </div>
      <div className="admin-card-foot">
        {f.status === 'PAID'
          ? <Status tone="ok">Paid {formatDate(f.paidAt)} · {METHOD_LABEL[f.method] || f.method}{f.providerRef ? ` · ${f.providerRef}` : ''}</Status>
          : f.status === 'EXPIRED' ? <Status>Cancelled</Status>
            : <Status tone="warn">{f.claimedRef ? 'Payment to check' : 'Pending'}</Status>}
        {f.status === 'PAID' && !ask && <button className="btn btn-line" onClick={() => setAsk('undo')}><RotateCcw size={16} /> Undo</button>}
        {f.status === 'PENDING' && !open && !ask && (
          <div className="admin-actions">
            {f.student.phone && <a className="btn btn-line" href={`tel:${f.student.phone}`}><Phone size={16} /> Call</a>}
            {f.claimedRef && <button className="btn btn-line" onClick={() => setAsk('reject')}><X size={16} /> Not received</button>}
            <button className="btn btn-gold" onClick={() => setOpen(true)}><Check size={16} /> Mark paid</button>
          </div>
        )}
      </div>
      {f.status === 'PENDING' && f.claimedRef && (
        <p className="muted small">Says they paid by UPI on {formatDate(f.claimedAt)} · reference <b className="gold">{f.claimedRef}</b>. Check your UPI app or bank before marking it paid.</p>
      )}
      {f.status === 'PENDING' && f.claimRejectedRef && (
        <p className="muted small">Reference {f.claimRejectedRef} wasn’t found. Their dashboard asks them to check it.{f.student.phone && <> <a className="gold" href={`${waLink(f.student.phone)}?text=${encodeURIComponent(chase)}`} target="_blank" rel="noreferrer">Tell them on WhatsApp</a></>}</p>
      )}
      {ask && (
        <div className="admin-panel">
          <p className="small">{ask === 'undo'
            ? `Change this back to unpaid?${f.startedMembership ? ' This payment started their membership, so that goes back to waiting too.' : ' Their membership dates stay the same.'}`
            : `No payment found with reference ${f.claimedRef}? They’ll be asked to check it and send it again.`}</p>
          <div className="admin-panel-actions">
            <button type="button" className="btn btn-line" onClick={() => setAsk(null)}>Cancel</button>
            <button type="button" className="btn btn-gold" disabled={busy} onClick={() => act(() => (ask === 'undo' ? admin.undoPaid(f.id) : admin.rejectReference(f.id)))}>{ask === 'undo' ? 'Mark as unpaid' : 'Ask them to check'}</button>
          </div>
        </div>
      )}
      {err && !open && <div className="form-error" role="alert">{err}</div>}
      {open && (
        <form className="admin-panel" onSubmit={save}>
          <PaymentFields value={pay} onChange={setPay} />
          {err && <div className="form-error" role="alert">{err}</div>}
          <div className="admin-panel-actions">
            <button type="button" className="btn btn-line" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn btn-gold" disabled={busy}>{busy ? <Loader2 className="spin" size={16} /> : <Check size={16} />} Save</button>
          </div>
        </form>
      )}
    </li>
  );
}

/** Payments a member has reported come first. */
const toCheck = (f) => (f.status === 'PENDING' && f.claimedRef ? 1 : 0);

function FeesTab({ onChanged }) {
  const [status, setStatus] = useState('PENDING');
  const state = useLoad(() => admin.fees(status), [status]);
  const total = (state.data || []).reduce((a, f) => a + f.amount, 0);
  return (
    <>
      <Segmented value={status} onChange={setStatus} options={[['PENDING', 'Pending'], ['PAID', 'Paid'], ['', 'All']]} />
      {state.data?.length > 0 && <p className="muted admin-total">{state.data.length} fee{state.data.length === 1 ? '' : 's'} · {formatPrice(total)}</p>}
      <Loading state={state} empty={status === 'PENDING' ? 'Nothing outstanding. 🎉' : 'No fees yet.'}>
        <ul className="admin-list">
          {[...(state.data || [])].sort((a, b) => toCheck(b) - toCheck(a)).map((f) => <FeeRow key={f.id} f={f} onChanged={() => { state.reload(); onChanged(); }} />)}
        </ul>
      </Loading>
    </>
  );
}

// ---------------------------------------------------------------- Plans

const EMPTY_PLAN = { name: '', price: '', durationValue: 1, durationUnit: 'MONTHS', note: '', tag: '', isTrial: false, active: true, sortOrder: 0 };

function PlanForm({ initial, onSaved, onCancel }) {
  const [p, setP] = useState({ ...EMPTY_PLAN, ...initial, note: initial?.note || '', tag: initial?.tag || '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setP({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function save(e) {
    e.preventDefault();
    setBusy(true); setErr('');
    const body = {
      name: p.name, price: Number(p.price), durationValue: Number(p.durationValue), durationUnit: p.durationUnit,
      note: p.note, tag: p.tag, isTrial: p.isTrial, active: p.active, sortOrder: Number(p.sortOrder) || 0,
    };
    try {
      await (initial?.id ? admin.updatePlan(initial.id, body) : admin.createPlan(body));
      await loadPlans({ fresh: true }); // refresh the public site's copy
      onSaved();
    } catch (e) { setErr(e.message); setBusy(false); }
  }

  return (
    <form className="admin-panel plan-form" onSubmit={save}>
      <label className="field"><span className="field-label">Name</span><input value={p.name} onChange={set('name')} required maxLength={40} placeholder="e.g. 3 Months" /></label>
      <div className="form-row">
        <label className="field"><span className="field-label">Price (₹)</span><input type="number" inputMode="numeric" min="0" value={p.price} onChange={set('price')} required /></label>
        <label className="field"><span className="field-label">Duration</span>
          <span className="input-pair">
            <input type="number" inputMode="numeric" min="1" value={p.durationValue} onChange={set('durationValue')} required />
            <select value={p.durationUnit} onChange={set('durationUnit')}><option value="DAYS">days</option><option value="MONTHS">months</option></select>
          </span>
        </label>
      </div>
      <div className="form-row">
        <label className="field"><span className="field-label">Short note</span><input value={p.note} onChange={set('note')} maxLength={80} placeholder="Half a season" /></label>
        <label className="field"><span className="field-label">Badge</span><input value={p.tag} onChange={set('tag')} maxLength={20} placeholder="Popular" /></label>
      </div>
      <label className="field"><span className="field-label">Display order</span><input type="number" inputMode="numeric" min="0" value={p.sortOrder} onChange={set('sortOrder')} /></label>
      <label className="check">
        <input type="checkbox" checked={p.isTrial} onChange={set('isTrial')} />
        <span className="check-box" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>
        <span>Free trial — only offered to brand-new players</span>
      </label>
      <label className="check">
        <input type="checkbox" checked={p.active} onChange={set('active')} />
        <span className="check-box" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>
        <span>Show on the website (untick to retire the plan)</span>
      </label>
      {initial?.id && <p className="muted small">Changes apply to new sign-ups only — existing members keep the price they joined at.</p>}
      {err && <div className="form-error" role="alert">{err}</div>}
      <div className="admin-panel-actions">
        <button type="button" className="btn btn-line" onClick={onCancel}>Cancel</button>
        <button className="btn btn-gold" disabled={busy}>{busy ? <Loader2 className="spin" size={16} /> : <Check size={16} />} Save plan</button>
      </div>
    </form>
  );
}

function PlansTab() {
  const state = useLoad(() => admin.plans());
  const [editing, setEditing] = useState(null); // plan id, 'new', or null
  const done = () => { setEditing(null); state.reload(); };
  return (
    <>
      {editing === 'new'
        ? <PlanForm onSaved={done} onCancel={() => setEditing(null)} />
        : <button className="btn btn-gold btn-block admin-add" onClick={() => setEditing('new')}><Plus size={18} /> Add a plan</button>}
      <Loading state={state} empty="No plans yet.">
        <ul className="admin-list">
          {state.data?.map((p) => (
            <li key={p.id} className={`admin-card ${p.active ? '' : 'is-off'}`}>
              {editing === p.id ? (
                <PlanForm initial={p} onSaved={done} onCancel={() => setEditing(null)} />
              ) : (
                <>
                  <div className="admin-card-head">
                    <div>
                      <b className="admin-card-title">{p.name} {p.tag && <Status tone="gold">{p.tag}</Status>}</b>
                      <span className="muted">{formatDuration(p)}{p.note ? ` · ${p.note}` : ''}</span>
                    </div>
                    <b className="admin-amount">{formatPrice(p.price)}</b>
                  </div>
                  <div className="admin-card-foot">
                    <span className="admin-badges">
                      {p.active ? <Status tone="ok">On website</Status> : <Status>Hidden</Status>}
                      {p.isTrial && <Status>Trial</Status>}
                      <span className="muted small">{p._count.registrations} registration{p._count.registrations === 1 ? '' : 's'}</span>
                    </span>
                    <button className="btn btn-line" onClick={() => setEditing(p.id)}><Pencil size={16} /> Edit</button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      </Loading>
    </>
  );
}

// ---------------------------------------------------------------- Staff

function StaffTab() {
  const me = getUser();
  const state = useLoad(() => admin.staff());
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', role: 'COACH' });
  const [secret, setSecret] = useState(null);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function create(e) {
    e.preventDefault();
    setBusy('new'); setErr('');
    try {
      const r = await admin.createStaff({ ...form, phone: form.phone || undefined });
      setSecret({ email: r.user.email, password: r.temporaryPassword });
      setForm({ name: '', email: '', phone: '', role: 'COACH' });
      setAdding(false);
      state.reload();
    } catch (e) { setErr(e.message); } finally { setBusy(''); }
  }

  async function act(id, fn) {
    setBusy(id); setErr('');
    try { await fn(); state.reload(); } catch (e) { setErr(e.message); } finally { setBusy(''); }
  }

  return (
    <>
      {secret && <TempPassword {...secret} onClose={() => setSecret(null)} />}
      {err && <div className="form-error" role="alert">{err}</div>}
      {adding ? (
        <form className="admin-panel" onSubmit={create}>
          <label className="field"><span className="field-label">Full name</span><input value={form.name} onChange={set('name')} required maxLength={80} /></label>
          <label className="field"><span className="field-label">Email</span><input type="email" value={form.email} onChange={set('email')} required autoCapitalize="none" /></label>
          <label className="field"><span className="field-label">Phone <small className="muted">(can be used to log in)</small></span><input type="tel" value={form.phone} onChange={set('phone')} placeholder="+91" /></label>
          <label className="field"><span className="field-label">Role</span>
            <select value={form.role} onChange={set('role')}>
              <option value="COACH">Coach</option><option value="HEADCOACH">Head Coach</option><option value="SUPERADMIN">Super Admin</option>
            </select>
          </label>
          <div className="admin-panel-actions">
            <button type="button" className="btn btn-line" onClick={() => setAdding(false)}>Cancel</button>
            <button className="btn btn-gold" disabled={busy === 'new'}>{busy === 'new' ? <Loader2 className="spin" size={16} /> : <Plus size={16} />} Create account</button>
          </div>
        </form>
      ) : (
        <button className="btn btn-gold btn-block admin-add" onClick={() => setAdding(true)}><Plus size={18} /> Add staff member</button>
      )}

      <Loading state={state} empty="No staff accounts yet.">
        <ul className="admin-list">
          {state.data?.map((u) => (
            <li key={u.id} className={`admin-card ${u.active ? '' : 'is-off'}`}>
              <div className="admin-card-head">
                <div>
                  <b className="admin-card-title">{u.name || u.email} {u.id === me?.id && <Status>You</Status>}</b>
                  {(u.name || u.phone) && <span className="muted">{u.name ? u.email : ''}{u.name && u.phone ? ' · ' : ''}{u.phone || ''}</span>}
                </div>
                {u.active ? <Status tone="ok">{ROLE_LABEL[u.role]}</Status> : <Status>Deactivated</Status>}
              </div>
              {u.role === 'COACH' && (
                <span className="muted small">
                  Squads: {u.coach?.categories?.length ? u.coach.categories.map((c) => SQUAD_BY_CATEGORY[c].split(' · ')[1]).join(', ') : 'none yet'} · <Link className="gold" to="/coach">assign in Coach tools → Coaches</Link>
                </span>
              )}
              {u.id !== me?.id && (
                <div className="admin-actions">
                  <select aria-label="Role" value={u.role} disabled={busy === u.id} onChange={(e) => act(u.id, () => admin.updateStaff(u.id, { role: e.target.value }))}>
                    <option value="COACH">Coach</option><option value="HEADCOACH">Head Coach</option><option value="SUPERADMIN">Super Admin</option>
                  </select>
                  <button className="btn btn-line" disabled={busy === u.id} onClick={() => act(u.id, async () => {
                    const r = await admin.resetStaffPassword(u.id); setSecret({ email: u.email, password: r.temporaryPassword });
                  })}><KeyRound size={16} /> Reset password</button>
                  <button className="btn btn-line" disabled={busy === u.id} onClick={() => act(u.id, () => admin.updateStaff(u.id, { active: !u.active }))}>
                    {u.active ? 'Deactivate' : 'Reactivate'}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </Loading>
    </>
  );
}

// ---------------------------------------------------------------- Page

export default function Admin() {
  const user = getUser();
  const navigate = useNavigate();
  const [tab, setTab] = useState('enquiries');
  const summary = useLoad(() => admin.summary().catch((e) => { if (e.status === 401) navigate('/login'); throw e; }));

  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'SUPERADMIN') return <Navigate to="/dashboard" replace />;

  const s = summary.data;
  return (
    <section className="admin">
      <div className="wrap">
        <header className="admin-head">
          <div>
            <span className="kicker">Super Admin</span>
            <h1 className="display">Academy admin</h1>
            <Link className="text-link" to="/coach">Coach tools: attendance, marks, matches, photos →</Link>
          </div>
          {s && (
            <div className="admin-stats">
              <button onClick={() => setTab('enquiries')}><b>{s.newEnquiries}</b><span>new enquiries</span></button>
              <button onClick={() => setTab('fees')}><b>{formatPrice(s.pendingFees.amount).replace('Free', '₹0')}</b><span>{s.pendingFees.count} unpaid</span></button>
              <div><b>{s.activeMembers}</b><span>active members</span></div>
            </div>
          )}
        </header>

        <nav className="admin-tabs" aria-label="Admin sections">
          {TABS.map(([id, label, Icon]) => (
            <button key={id} className={tab === id ? 'is-on' : ''} onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined}>
              <Icon size={18} /> {label}
              {id === 'enquiries' && s?.newEnquiries > 0 && <i className="badge">{s.newEnquiries}</i>}
              {id === 'fees' && s?.paymentsToCheck > 0 && <i className="badge">{s.paymentsToCheck}</i>}
              {id === 'inbox' && s?.pendingRegistrations + s?.readyToMoveUp > 0 && <i className="badge">{s.pendingRegistrations + s.readyToMoveUp}</i>}
            </button>
          ))}
        </nav>

        <div className="admin-body">
          {tab === 'enquiries' && <EnquiriesTab onChanged={summary.reload} />}
          {tab === 'inbox' && <InboxTab onChanged={summary.reload} />}
          {tab === 'fees' && <FeesTab onChanged={summary.reload} />}
          {tab === 'plans' && <PlansTab />}
          {tab === 'staff' && <StaffTab />}
          {tab === 'coaches' && <CoachesTab />}
          {tab === 'settings' && <SettingsTab />}
        </div>
      </div>
    </section>
  );
}
