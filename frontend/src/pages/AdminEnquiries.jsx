import React, { useEffect, useState } from 'react';
import { Check, Copy, Link2, Loader2, Mail, MessageCircle, Phone, Plus, Trash2, UserPlus, X } from 'lucide-react';
import { admin } from '../lib/api';
import { formatDate, formatDuration, usePlans } from '../lib/plans';
import { formatPrice } from '../data';
import { EMPTY_PLAYER, PlayerFields, checkPlayer, playerPayload } from '../components/form';
import { Loading, Segmented, Status, TempPassword, todayISO, useLoad, waLink } from '../components/admin';

const STATUS = {
  NEW: ['New', 'warn'], CONTACTED: ['Called', 'gold'], TRIAL_BOOKED: ['Trial booked', 'gold'],
  APPROVED: ['Approved', 'ok'], ENROLLED: ['Enrolled', 'ok'], CLOSED: ['Closed', 'muted'],
};
const formatDateTime = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

function PlanAndStart({ value, onChange }) {
  const { plans } = usePlans();
  const paid = (plans || []).filter((p) => !p.isTrial);
  useEffect(() => { if (!value.planId && paid.length) onChange({ ...value, planId: paid[0].id }); }, [plans]);
  return (
    <div className="form-row">
      <label className="field"><span className="field-label">Plan</span>
        <select value={value.planId} onChange={(e) => onChange({ ...value, planId: e.target.value })} required>
          {paid.map((p) => <option key={p.id} value={p.id}>{p.name} · {formatDuration(p)} · {formatPrice(p.price)}</option>)}
        </select>
      </label>
      <label className="field"><span className="field-label">Membership starts</span>
        <input type="date" min={todayISO()} value={value.startsAt} onChange={(e) => onChange({ ...value, startsAt: e.target.value })} required />
      </label>
    </div>
  );
}

function Actions({ busy, onCancel, label, icon: Icon = Check }) {
  return (
    <div className="admin-panel-actions">
      <button type="button" className="btn btn-line" onClick={onCancel}>Cancel</button>
      <button className="btn btn-gold" disabled={busy}>{busy ? <Loader2 className="spin" size={16} /> : <Icon size={16} />} {label}</button>
    </div>
  );
}

/** The enrolment link, ready to send for free from the academy's own WhatsApp or email. */
function InviteLink({ e, invite, onClose }) {
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}/enrol/${invite.token}`;
  const text = `Hi ${e.guardianName || e.playerName}, good news! ${e.playerName} has been selected to join Lansa Football Academy. Please complete the enrolment here: ${link}\n\nThe link works once and is valid until ${formatDate(invite.expiresAt)}.`;
  const copy = () => navigator.clipboard?.writeText(link).then(() => setCopied(true));
  return (
    <div className="temp-pw" role="status">
      <div className="admin-card-head">
        <b>Enrolment link for {e.playerName}</b>
        <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
      </div>
      <code style={{ overflowWrap: 'anywhere' }}>{link}</code>
      <p className="muted small">Valid until {formatDate(invite.expiresAt)}. It’s shown only now, but you can create a new one at any time.</p>
      <div className="admin-actions">
        <a className="btn btn-gold" href={`${waLink(e.phone)}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer"><MessageCircle size={16} /> WhatsApp</a>
        {e.email && <a className="btn btn-line" href={`mailto:${e.email}?subject=${encodeURIComponent('Join Lansa Football Academy')}&body=${encodeURIComponent(text)}`}><Mail size={16} /> Email</a>}
        <button className="btn btn-line" onClick={copy}><Copy size={16} /> {copied ? 'Copied' : 'Copy'}</button>
      </div>
    </div>
  );
}

function EnquiryCard({ e, onChanged, onInvite, onEnrolled }) {
  const [panel, setPanel] = useState(''); // '', 'followup', 'approve', 'enrol', 'delete'
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [follow, setFollow] = useState({ status: e.status === 'NEW' ? 'CONTACTED' : e.status, trialAt: '', adminNote: e.adminNote || '' });
  const [plan, setPlan] = useState({ planId: '', startsAt: todayISO() });
  const [f, setF] = useState({ ...EMPTY_PLAYER, playerName: e.playerName, guardianName: e.guardianName || '', phone: e.phone, email: e.email || '' });
  const [errors, setErrors] = useState({});
  const [label, tone] = STATUS[e.status];
  const isOpen = !['ENROLLED', 'CLOSED'].includes(e.status);
  const close = () => { setPanel(''); setErr(''); };

  async function run(ev, fn) {
    ev.preventDefault();
    setBusy(true); setErr('');
    try { await fn(); close(); onChanged(); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  }

  const saveFollowup = (ev) => run(ev, () => admin.updateEnquiry(e.id, {
    adminNote: follow.adminNote,
    // Saving only a note must not cancel an approved player's link.
    ...(follow.status !== e.status ? { status: follow.status } : {}),
    ...(follow.status === 'TRIAL_BOOKED' && follow.trialAt ? { trialAt: new Date(follow.trialAt).toISOString() } : {}),
  }));
  const erase = (ev) => run(ev, () => admin.removeEnquiry(e.id));
  const approve = (ev) => run(ev, async () => onInvite(e, await admin.approveEnquiry(e.id, plan)));
  const enrol = (ev) => {
    const er = checkPlayer(f);
    setErrors(er);
    if (Object.keys(er).length) { ev.preventDefault(); setErr('Please check the highlighted details.'); return; }
    run(ev, async () => onEnrolled(await admin.enrolEnquiry(e.id, { ...playerPayload(f), ...plan })));
  };

  return (
    <li className="admin-card">
      <div className="admin-card-head">
        <div>
          <b className="admin-card-title">{e.playerName}</b>
          <span className="muted">{e.age != null ? `${e.age} yrs · ` : ''}Enquired {formatDate(e.createdAt)}</span>
        </div>
        <Status tone={tone}>{label}</Status>
      </div>
      <dl className="admin-facts">
        <div><dt>Contact</dt><dd>{e.guardianName ? `${e.guardianName} (parent)` : 'Player'} · {e.phone}{e.email ? ` · ${e.email}` : ''}</dd></div>
        {e.interest && <div><dt>Interested in</dt><dd>{e.interest}</dd></div>}
        {e.trialAt && <div><dt>Trial</dt><dd>{formatDateTime(e.trialAt)}</dd></div>}
        {e.status === 'APPROVED' && <div><dt>Link</dt><dd>{e.linkActive ? `Waiting for the form · valid until ${formatDate(e.inviteExpiresAt)}` : 'Expired: create a new link'}</dd></div>}
        {e.message && <div><dt>Message</dt><dd>{e.message}</dd></div>}
        {e.adminNote && <div><dt>Your note</dt><dd>{e.adminNote}</dd></div>}
      </dl>

      {panel === 'followup' && (
        <form className="admin-panel" onSubmit={saveFollowup}>
          <label className="field"><span className="field-label">Status</span>
            <select value={follow.status} onChange={(ev) => setFollow({ ...follow, status: ev.target.value })}>
              {e.status === 'APPROVED' && <option value="APPROVED">Approved</option>}
              <option value="NEW">New</option><option value="CONTACTED">Called</option><option value="TRIAL_BOOKED">Trial booked</option><option value="CLOSED">Closed (not joining)</option>
            </select>
          </label>
          {e.status === 'APPROVED' && follow.status !== 'APPROVED' && <p className="muted small">This cancels the enrolment link already sent.</p>}
          {follow.status === 'TRIAL_BOOKED' && (
            <label className="field"><span className="field-label">Trial date and time</span>
              <input type="datetime-local" value={follow.trialAt} onChange={(ev) => setFollow({ ...follow, trialAt: ev.target.value })} required={!e.trialAt} />
            </label>
          )}
          <label className="field"><span className="field-label">Note</span>
            <textarea rows={2} maxLength={500} value={follow.adminNote} onChange={(ev) => setFollow({ ...follow, adminNote: ev.target.value })} />
          </label>
          {err && <div className="form-error" role="alert">{err}</div>}
          <Actions busy={busy} onCancel={close} label="Save" />
        </form>
      )}
      {panel === 'approve' && (
        <form className="admin-panel" onSubmit={approve}>
          <p className="muted small">This selects the player and creates a private link for the family to fill in their details.</p>
          <PlanAndStart value={plan} onChange={setPlan} />
          {err && <div className="form-error" role="alert">{err}</div>}
          <Actions busy={busy} onCancel={close} label="Create link" icon={Link2} />
        </form>
      )}
      {panel === 'enrol' && (
        <form className="admin-panel" onSubmit={enrol} noValidate>
          <PlayerFields f={f} setF={setF} errors={errors} setErrors={setErrors} byAdmin />
          <PlanAndStart value={plan} onChange={setPlan} />
          {err && <div className="form-error" role="alert">{err}</div>}
          <Actions busy={busy} onCancel={close} label="Enrol player" icon={UserPlus} />
        </form>
      )}

      {panel === 'delete' && (
        <div className="admin-panel">
          <p className="small">Delete {e.playerName}’s enquiry and contact details for good? This can’t be undone.</p>
          {err && <div className="form-error" role="alert">{err}</div>}
          <div className="admin-panel-actions">
            <button type="button" className="btn btn-line" onClick={close}>Keep</button>
            <button type="button" className="btn btn-gold" disabled={busy} onClick={erase}>Delete for good</button>
          </div>
        </div>
      )}

      {!panel && e.status !== 'ENROLLED' && (
        <div className="admin-actions">
          <a className="btn btn-line" href={`tel:${e.phone}`}><Phone size={16} /> Call</a>
          <a className="btn btn-line" href={waLink(e.phone)} target="_blank" rel="noreferrer"><MessageCircle size={16} /> WhatsApp</a>
          <button className="btn btn-line" onClick={() => setPanel('followup')}>Update</button>
          {e.status === 'CLOSED' && <button className="btn btn-line" onClick={() => setPanel('delete')}><Trash2 size={16} /> Delete</button>}
          {isOpen && <button className="btn btn-line" onClick={() => setPanel('enrol')}><UserPlus size={16} /> Fill in myself</button>}
          {isOpen && <button className="btn btn-gold" onClick={() => setPanel('approve')}><Link2 size={16} /> {e.status === 'APPROVED' ? 'New link' : 'Approve & get link'}</button>}
        </div>
      )}
    </li>
  );
}

function AddEnquiry({ onDone, onCancel }) {
  const [f, setF] = useState({ playerName: '', age: '', guardianName: '', phone: '', email: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function save(e) {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      await admin.createEnquiry({
        playerName: f.playerName, phone: f.phone, age: f.age ? Number(f.age) : undefined,
        guardianName: f.guardianName || undefined, email: f.email || undefined,
      });
      onDone();
    } catch (x) { setErr(x.message); setBusy(false); }
  }
  return (
    <form className="admin-panel" onSubmit={save}>
      <div className="form-row">
        <label className="field"><span className="field-label">Player’s name</span><input value={f.playerName} onChange={set('playerName')} required minLength={2} maxLength={80} /></label>
        <label className="field"><span className="field-label">Age</span><input type="number" min="4" max="90" value={f.age} onChange={set('age')} /></label>
      </div>
      <label className="field"><span className="field-label">Parent / guardian</span><input value={f.guardianName} onChange={set('guardianName')} maxLength={80} /></label>
      <div className="form-row">
        <label className="field"><span className="field-label">Phone</span><input type="tel" value={f.phone} onChange={set('phone')} required placeholder="+91" /></label>
        <label className="field"><span className="field-label">Email</span><input type="email" value={f.email} onChange={set('email')} autoCapitalize="none" /></label>
      </div>
      {err && <div className="form-error" role="alert">{err}</div>}
      <Actions busy={busy} onCancel={onCancel} label="Add enquiry" icon={Plus} />
    </form>
  );
}

export default function EnquiriesTab({ onChanged }) {
  const [group, setGroup] = useState('open');
  const [adding, setAdding] = useState(false);
  const [invite, setInvite] = useState(null);
  const [secret, setSecret] = useState(null);
  const state = useLoad(() => admin.enquiries(group), [group]);
  const refresh = () => { state.reload(); onChanged(); };
  const top = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  return (
    <>
      {invite && <InviteLink {...invite} onClose={() => setInvite(null)} />}
      {secret && <TempPassword {...secret} who="the family" onClose={() => setSecret(null)} />}
      {adding
        ? <AddEnquiry onCancel={() => setAdding(false)} onDone={() => { setAdding(false); refresh(); }} />
        : <button className="btn btn-line btn-block admin-add" onClick={() => setAdding(true)}><Plus size={18} /> Add an enquiry (phone or walk-in)</button>}
      <Segmented value={group} onChange={setGroup} options={[['open', 'Open'], ['enrolled', 'Enrolled'], ['closed', 'Closed']]} />
      <Loading state={state} empty={group === 'open' ? 'No open enquiries.' : 'Nothing here yet.'}>
        <ul className="admin-list">
          {state.data?.map((e) => (
            <EnquiryCard
              key={`${e.id}-${e.updatedAt}`} e={e} onChanged={refresh}
              onInvite={(enquiry, i) => { setInvite({ e: enquiry, invite: i }); top(); }}
              onEnrolled={(r) => { setSecret({ email: r.email, password: r.temporaryPassword }); top(); }}
            />
          ))}
        </ul>
      </Loading>
    </>
  );
}
