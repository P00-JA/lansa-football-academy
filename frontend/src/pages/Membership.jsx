import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Loader2, Phone, PartyPopper, Store, MessageCircle } from 'lucide-react';
import crest from '../assets/crest.png';
import { ACADEMY, formatPrice } from '../data';
import { getUser, me, changePlan } from '../lib/api';
import { usePlans, formatDuration, formatDate } from '../lib/plans';
import PayOnline from '../components/PayOnline';

function PlanPicker({ plans, value, onChange, currentId, trialLocked }) {
  if (!plans) return <p className="muted dash-loading"><Loader2 className="spin" size={18} /> Loading plans…</p>;
  return (
    <div className="plan-pick">
      {plans.map((p) => {
        const locked = p.isTrial && trialLocked;
        return (
          <label key={p.id} className={`plan-option ${value === p.id ? 'is-on' : ''} ${locked ? 'is-locked' : ''}`}>
            <input type="radio" name="plan" value={p.id} checked={value === p.id} onChange={onChange} disabled={locked} />
            <span className="plan-radio" aria-hidden="true" />
            <span className="plan-option-name">
              {p.name}
              {currentId === p.id ? <em className="is-current">Current plan</em> : p.tag && <em>{p.tag}</em>}
              <small>{locked ? 'For new players only' : `${formatDuration(p)}${p.note ? ` · ${p.note}` : ''}`}</small>
            </span>
            <b>{formatPrice(p.price)}</b>
          </label>
        );
      })}
    </div>
  );
}

/** After a plan change: how to pay, and what happens next. */
function Done({ playerName }) {
  const [profile, setProfile] = useState(null);
  const [offline, setOffline] = useState(false);
  const [err, setErr] = useState('');
  const refresh = () => me().then(setProfile).catch((e) => setErr(e.message));
  useEffect(() => { refresh(); }, []);

  const reg = profile?.registration;
  const fee = profile?.fee;
  const due = fee?.status === 'PENDING' && fee.amount > 0;
  const paid = fee?.status === 'PAID';

  return (
    <div className="signup-done">
      <span className="done-icon"><PartyPopper size={34} /></span>
      <span className="kicker">{paid ? 'Payment received' : 'Plan updated'}</span>
      <h1 className="display">
        You chose <span className="gold">{reg?.plan || 'a new plan'}.</span>
      </h1>

      {!profile && !err && <p className="muted dash-loading"><Loader2 className="spin" size={18} /> Just a moment…</p>}
      {err && <div className="form-error" role="alert">{err}</div>}

      {due && !offline && (
        <div className="pay-choice">
          <h2>How would you like to pay {formatPrice(fee.amount)}?</h2>
          {profile.onlinePayments && <PayOnline feeId={fee.id} amount={fee.amount} onPaid={refresh} />}
          <button type="button" className="btn btn-line btn-lg btn-block" onClick={() => setOffline(true)}>
            <Store size={18} /> Pay at the academy
          </button>
          <p className="muted">{profile.onlinePayments ? 'UPI, cards and net banking online — or cash / UPI when you visit.' : 'Pay by cash or UPI when you visit. Online payment is coming soon.'}</p>
        </div>
      )}

      {profile && (
        <ol className="done-steps">
          <li className="is-done"><Check size={16} /> {`${playerName} · ${reg?.plan} plan selected`}</li>
          {paid && reg?.confirmed && (
            <li className="is-done"><Check size={16} /> Paid {formatPrice(fee.amount)} · valid {formatDate(reg.startsAt)} – {formatDate(reg.endsAt)}</li>
          )}
          {due && offline && (
            <li><span className="done-n">2</span><span>Pay <b>{formatPrice(fee.amount)}</b> at the academy (cash or UPI). The academy will then start your new plan.</span></li>
          )}
        </ol>
      )}

      <div className="done-actions">
        {profile?.whatsappLink && (
          <a className="btn btn-gold btn-lg btn-block" href={profile.whatsappLink} target="_blank" rel="noreferrer"><MessageCircle size={18} /> Request to join the squad WhatsApp group</a>
        )}
        {(!due || offline) && <a className="btn btn-line btn-lg btn-block" href={`tel:${ACADEMY.phone}`}><Phone size={18} /> Call the academy</a>}
        <Link className="btn btn-line btn-lg btn-block" to="/dashboard">Go to my dashboard <ArrowRight size={18} /></Link>
      </div>
    </div>
  );
}

/** Logged-in players choosing a plan: no details form, just pick and confirm. */
function ChangePlan({ user }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { plans } = usePlans();
  const [profile, setProfile] = useState(null);
  const [plan, setPlan] = useState(params.get('plan'));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (user.role !== 'STUDENT_PARENT') return;
    me().then(setProfile).catch((e) => (e.status === 401 ? navigate('/login', { replace: true }) : setErr(e.message)));
  }, []);

  // Default the selection to the plan the player is on, once both are loaded.
  useEffect(() => {
    if (!plans || !profile || (plan && plans.some((p) => p.id === plan))) return;
    setPlan(plans.find((p) => p.id === profile.registration?.planId)?.id || plans.find((p) => !p.isTrial)?.id);
  }, [plans, profile]);

  if (user.role !== 'STUDENT_PARENT') {
    return (
      <section className="signup"><div className="signup-card">
        <span className="kicker">Staff account</span>
        <h1 className="display">Plans are for players.</h1>
        <p className="muted">You’re logged in as {user.email}. New players are added in Admin → Enquiries.</p>
        <Link className="btn btn-line btn-lg" to="/dashboard">Dashboard</Link>
      </div></section>
    );
  }

  const reg = profile?.registration;
  const chosen = plans?.find((p) => p.id === plan);
  const unchanged = !!chosen && reg?.planId === chosen.id && !reg?.confirmed;
  const trialLocked = !!profile?.everOnPaidPlan || (!!reg && !plans?.find((p) => p.id === reg.planId)?.isTrial);

  async function confirm() {
    setBusy(true);
    setErr('');
    try {
      setProfile(await changePlan(plan));
      setDone(true);
      window.scrollTo(0, 0);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (done) return <section className="signup"><div className="signup-card"><Done playerName={profile.player?.name || ''} /></div></section>;

  return (
    <section className="signup">
      <div className="signup-card">
        <div className="signup-head">
          <img src={crest} alt="" />
          <div>
            <span className="kicker">{profile?.player?.name || user.email}</span>
            <h1 className="display">Choose your plan.</h1>
          </div>
        </div>
        <p className="muted">
          {reg && <>You’re on <b className="gold">{reg.plan}</b>.</>}
          {reg && !reg.confirmed && ' It hasn’t started yet, so switching simply replaces it.'}
          {reg?.confirmed && reg.endsAt && ` Your current plan runs until ${formatDate(reg.endsAt)}; a new plan starts after it.`}
        </p>

        <PlanPicker plans={profile ? plans : null} value={plan} onChange={(e) => setPlan(e.target.value)} currentId={reg?.planId} trialLocked={trialLocked} />

        {chosen && profile && (
          <div className="summary">
            <div><span>Player</span><b>{profile.player?.name}</b></div>
            <div><span>New plan</span><b>{chosen.name} · {formatDuration(chosen)}</b></div>
            <div className="summary-total"><span>{chosen.price ? 'To pay' : 'Cost'}</span><b>{formatPrice(chosen.price)}</b></div>
            {chosen.price > 0 && <p>You can pay online or at the academy on the next screen.</p>}
          </div>
        )}
        {err && <div className="form-error" role="alert">{err}</div>}

        <div className="signup-nav">
          <Link className="btn btn-line btn-lg" to="/dashboard"><ArrowLeft size={18} /> Dashboard</Link>
          <button className="btn btn-gold btn-lg" onClick={confirm} disabled={busy || !profile || !chosen || unchanged}>
            {busy ? <><Loader2 className="spin" size={18} /> Saving…</>
              : unchanged ? 'Your current plan'
              : <>Confirm plan <Check size={18} /></>}
          </button>
        </div>
        <p className="form-foot">Adding another player? <Link to="/enquire">Send an enquiry</Link></p>
      </div>
    </section>
  );
}

/** Existing members renew or change plan here. New players start with an enquiry. */
export default function Membership() {
  const user = getUser();
  return user ? <ChangePlan user={user} /> : <Navigate to="/login" replace />;
}
