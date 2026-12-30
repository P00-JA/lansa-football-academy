import React, { useEffect, useState } from 'react';
import { useNavigate, Navigate, Link } from 'react-router-dom';
import {
  Wallet, Trophy, Star, LogOut, Phone, Clock, Users, Loader2, CalendarCheck, MessageCircle, LayoutDashboard, AlertTriangle, ClipboardCheck, KeyRound,
} from 'lucide-react';
import crest from '../assets/crest.png';
import { Reveal, Kicker } from '../components/ui';
import PayUpi from '../components/PayUpi';
import { me, getUser, clearSession, changePassword } from '../lib/api';
import { PasswordInput } from './Login';
import { formatDate } from '../lib/plans';
import { SQUAD_BY_CATEGORY, formatPrice } from '../data';
import { useAcademy } from '../lib/academy';

const ROLE_LABEL = {
  SUPERADMIN: 'Super Admin',
  HEADCOACH: 'Head Coach',
  COACH: 'Coach',
  STUDENT_PARENT: 'Player / Parent',
};
const DAY = 24 * 60 * 60 * 1000;

function PlayerView({ profile, refresh }) {
  const ACADEMY = useAcademy();
  const reg = profile.registration;
  const fee = profile.fee;
  const due = profile.enrolled && fee?.status === 'PENDING' && fee.amount > 0; // nothing to pay until the academy approves
  const m = profile.membership;
  const daysLeft = m ? Math.ceil((new Date(m.endsAt) - Date.now()) / DAY) : null;
  const upcoming = reg?.confirmed && reg.startsAt && new Date(reg.startsAt) > new Date();

  return (
    <>
      {due && (
        <Reveal className="dash-alert">
          <Wallet size={22} />
          <div>
            <b>{formatPrice(fee.amount)} due for the {fee.plan} plan</b>
            <p>
              {reg?.confirmed ? 'Your place is confirmed — please complete the payment.' : 'Pay now to start your new plan, or pay at the academy (cash or UPI).'}
            </p>
            {profile.upi && <PayUpi fee={fee} upi={profile.upi} onSent={refresh} />}
            <div className="dash-alert-actions">
              <a className="btn btn-line-ink" href={`tel:${ACADEMY.phone}`}><Phone size={16} /> Call the academy</a>
            </div>
          </div>
        </Reveal>
      )}

      {!due && reg && !reg.confirmed && (
        <Reveal className="dash-alert">
          <Clock size={22} />
          <div>
            <b>Registration awaiting confirmation</b>
            <p>The academy will call you to confirm your place. Once confirmed, you’ll get the link to request to join your squad’s WhatsApp group.</p>
            <div className="dash-alert-actions">
              <a className="btn btn-ink" href={`tel:${ACADEMY.phone}`}><Phone size={16} /> Call the academy</a>
              {profile.enrolled && <Link className="btn btn-line-ink" to="/membership">Change plan</Link>}
            </div>
          </div>
        </Reveal>
      )}

      {m && daysLeft <= 7 && !upcoming && (
        <Reveal className="dash-alert is-warn">
          <AlertTriangle size={22} />
          <div>
            <b>Your {m.plan} plan ends {daysLeft <= 1 ? 'tomorrow' : `in ${daysLeft} days`}</b>
            <p>Renew now so training continues without a break — the new plan starts when this one ends.</p>
            <Link className="btn btn-gold" to="/membership">Renew plan</Link>
          </div>
        </Reveal>
      )}

      {profile.whatsappLink && (
        <a className="whatsapp-row" href={profile.whatsappLink} target="_blank" rel="noreferrer">
          <MessageCircle size={20} /> <span><b>Squad WhatsApp group</b><small>Tap to request to join — the academy approves new members</small></span>
        </a>
      )}

      <div className="dash-grid">
        {[
          [Users, 'Squad', SQUAD_BY_CATEGORY[profile.player?.ageCategory] || '—'],
          [CalendarCheck, m ? 'Plan valid until' : 'Plan', m ? formatDate(m.endsAt) : reg?.plan || '—',
            m ? `${m.plan} · ${daysLeft} day${daysLeft === 1 ? '' : 's'} left` : reg ? (reg.confirmed ? `Starts ${formatDate(reg.startsAt)}` : 'Not confirmed yet') : null],
          [Trophy, 'Leaderboard', profile.rank ? `#${profile.rank}` : '—', profile.rank ? `${profile.marksTotal} marks in the squad` : 'No marks yet'],
          [Star, 'Latest coach rating', profile.rating != null ? `${profile.rating}/10` : '—', profile.rating == null ? 'No reviews yet' : null],
          [ClipboardCheck, 'Attendance · 30 days', profile.attendance?.total ? `${profile.attendance.present}/${profile.attendance.total}` : '—',
            profile.attendance?.total ? `${Math.round((profile.attendance.present / profile.attendance.total) * 100)}% of sessions` : 'No sessions recorded yet'],
        ].map(([Icon, label, value, sub], i) => (
          <Reveal key={label} delay={i * 0.06} className="dash-tile">
            <Icon size={22} />
            <span>{label}</span>
            <b className={String(value).length > 8 ? 'is-long' : ''}>{value}</b>
            {sub && <small>{sub}</small>}
          </Reveal>
        ))}
      </div>

      {profile.reviews?.length > 0 && (
        <div className="dash-reviews">
          <h2>Coach feedback</h2>
          <ul className="history">
            {profile.reviews.map((r) => (
              <li key={r.id}>
                <span className="history-score">{r.rating}<small>/10</small></span>
                <span className="history-main">
                  <span>{r.comment ? `“${r.comment}”` : 'Rated by the coach'}</span>
                  <small>{r.by} · {formatDate(r.createdAt)}</small>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {reg?.confirmed && (
        <div className="center-row"><Link className="btn btn-line" to="/membership">Renew or change plan</Link></div>
      )}
    </>
  );
}

function ChangePassword() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  async function save(e) {
    e.preventDefault();
    if (next.length < 8) { setMsg({ err: 'Use at least 8 characters for your new password.' }); return; }
    setBusy(true); setMsg(null);
    try {
      await changePassword(current, next);
      setOpen(false); setCurrent(''); setNext(''); setMsg({ ok: 'Your password has been changed.' });
    } catch (e) { setMsg({ err: e.message }); } finally { setBusy(false); }
  }

  return (
    <div style={{ marginTop: 32 }}>
      {msg?.ok && <p className="muted" role="status">{msg.ok}</p>}
      {!open ? <button className="btn btn-line" onClick={() => { setOpen(true); setMsg(null); }}><KeyRound size={16} /> Change password</button> : (
        <form className="admin-panel" onSubmit={save} style={{ maxWidth: 460 }}>
          <label className="field"><span className="field-label">Current password</span><PasswordInput value={current} onChange={(e) => setCurrent(e.target.value)} /></label>
          <label className="field"><span className="field-label">New password (at least 8 characters)</span><PasswordInput value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" /></label>
          {msg?.err && <div className="form-error" role="alert">{msg.err}</div>}
          <div className="admin-panel-actions">
            <button type="button" className="btn btn-line" onClick={() => { setOpen(false); setMsg(null); }}>Cancel</button>
            <button className="btn btn-gold" disabled={busy}>{busy && <Loader2 className="spin" size={16} />} Save password</button>
          </div>
        </form>
      )}
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');
  const cached = getUser();

  const refresh = () => me().then(setProfile).catch((e) => {
    if (e.status === 401) navigate('/login', { replace: true });
    else setError(e.message);
  });
  useEffect(() => { if (cached) refresh(); }, []);

  if (!cached) return <Navigate to="/login" replace />;

  function logout() {
    clearSession();
    navigate('/login');
  }

  const u = profile || cached;
  const isPlayer = u.role === 'STUDENT_PARENT';

  return (
    <section className="section dash">
      <div className="wrap">
        <div className="dash-head">
          <div className="dash-id">
            <img src={crest} alt="" />
            <div>
              <Kicker>{ROLE_LABEL[u.role] || u.role}</Kicker>
              <h1 className="display">{u.name || 'Dashboard'}</h1>
              <span className="muted">{u.email}</span>
            </div>
          </div>
          <button className="btn btn-line" onClick={logout}><LogOut size={18} /> Log out</button>
        </div>

        {!profile && !error && <p className="muted dash-loading"><Loader2 className="spin" size={18} /> Loading your details…</p>}
        {error && <div className="form-error" role="alert">{error}</div>}

        {isPlayer && profile && <PlayerView profile={profile} refresh={refresh} />}

        {u.role === 'SUPERADMIN' && (
          <div className="dash-alert is-ok">
            <LayoutDashboard size={22} />
            <div>
              <b>Academy admin</b>
              <p>Follow up enquiries, enrol players, record payments, and manage plans, staff, contact details and UPI. Coach tools cover attendance, marks, reviews, matches and photos.</p>
              <div className="dash-alert-actions">
                <Link className="btn btn-gold" to="/admin">Open admin</Link>
                <Link className="btn btn-line" to="/coach">Coach tools</Link>
              </div>
            </div>
          </div>
        )}

        {(u.role === 'COACH' || u.role === 'HEADCOACH') && (
          <div className="dash-alert is-ok">
            <ClipboardCheck size={22} />
            <div>
              <b>Coach tools</b>
              <p>Take attendance, award marks, write player reviews, and add matches and photos. You can also edit your profile on the Coaches page.</p>
              <Link className="btn btn-gold" to="/coach">Open coach tools</Link>
            </div>
          </div>
        )}

        {profile && <ChangePassword />}
      </div>
    </section>
  );
}
