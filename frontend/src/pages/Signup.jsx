import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, Loader2, Phone, PartyPopper, Store, MessageCircle } from 'lucide-react';
import crest from '../assets/crest.png';
import { ACADEMY, SQUAD_BY_CATEGORY, formatPrice, ageFromDob, categoryForAge } from '../data';
import { register, saveSession, getUser, clearSession, me, changePlan } from '../lib/api';
import { usePlans, formatDuration, formatDate } from '../lib/plans';
import PayOnline from '../components/PayOnline';
import { AuthSwitch } from './Login';

const STEPS = ['Plan', 'Player', 'Account'];
const today = new Date().toISOString().slice(0, 10);

function Field({ label, hint, error, children }) {
  return (
    <label className={`field ${error ? 'has-error' : ''}`}>
      <span className="field-label">{label}</span>
      {children}
      {error ? <span className="field-error">{error}</span> : hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

function Check2({ checked, onChange, children, error }) {
  return (
    <label className={`check ${error ? 'has-error' : ''}`}>
      <input type="checkbox" checked={checked} onChange={onChange} />
      <span className="check-box" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>
      <span>{children}{error && <span className="field-error"> {error}</span>}</span>
    </label>
  );
}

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

/** After sign-up or a plan change: how to pay, and what happens next. */
function Done({ playerName, changed = false }) {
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
      <span className="kicker">{paid ? 'Payment received' : changed ? 'Plan updated' : 'Registration received'}</span>
      <h1 className="display">
        {changed && reg
          ? <>You’re on <span className="gold">{reg.plan}.</span></>
          : <>Welcome to Lansa, <span className="gold">{playerName.split(' ')[0]}.</span></>}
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
          <li className="is-done"><Check size={16} /> {changed ? `${playerName} · ${reg?.plan} plan selected` : `Account created · ${reg?.plan} plan`}</li>
          {paid && reg?.confirmed && (
            <li className="is-done"><Check size={16} /> Paid {formatPrice(fee.amount)} · valid {formatDate(reg.startsAt)} – {formatDate(reg.endsAt)}</li>
          )}
          {due && offline && (
            <li><span className="done-n">2</span><span>Pay <b>{formatPrice(fee.amount)}</b> at the academy (cash or UPI). Our team will call to confirm your place — or call us now.</span></li>
          )}
          {!fee && <li><span className="done-n">2</span><span>The academy will call you to book your free trial session — or call us now.</span></li>}
          {!(paid && reg?.confirmed) && (
            <li><span className="done-n">3</span><span>Once confirmed, you’ll get the link to request to join your squad’s WhatsApp group.</span></li>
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

  const logoutAndSignup = () => { clearSession(); navigate('/signup'); };

  if (user.role !== 'STUDENT_PARENT') {
    return (
      <section className="signup"><div className="signup-card">
        <span className="kicker">Staff account</span>
        <h1 className="display">Plans are for players.</h1>
        <p className="muted">You’re logged in as {user.email}. Log out to register a new player.</p>
        <button className="btn btn-line btn-lg" onClick={logoutAndSignup}>Log out</button>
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

  if (done) return <section className="signup"><div className="signup-card"><Done playerName={profile.player?.name || ''} changed /></div></section>;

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
          You’re already registered{reg ? <> on <b className="gold">{reg.plan}</b></> : ''} — no need to fill in your details again.
          {reg && !reg.confirmed && ' Your registration isn’t confirmed yet, so switching simply replaces it.'}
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
        <p className="form-foot">Registering a different player? <button className="link-btn" onClick={logoutAndSignup}>Log out first</button></p>
      </div>
    </section>
  );
}

export default function SignupPage() {
  const user = getUser();
  return user ? <ChangePlan user={user} /> : <Signup />;
}

function Signup() {
  const [params] = useSearchParams();
  const { plans, error: plansErr } = usePlans();

  const [step, setStep] = useState(0);
  const [f, setF] = useState({
    planId: params.get('plan') || '', playerName: '', dateOfBirth: '', medicalNotes: '',
    guardianName: '', phone: '', email: '', password: '', consent: false, photoConsent: false,
  });
  const [errors, setErrors] = useState({});
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [serverErr, setServerErr] = useState('');
  const [done, setDone] = useState(false);

  // Pre-select the plan from the link, else the trial (or the first plan) once plans load.
  useEffect(() => {
    if (!plans || plans.some((p) => p.id === f.planId)) return;
    setF((x) => ({ ...x, planId: (plans.find((p) => p.isTrial) || plans[0])?.id || '' }));
  }, [plans]);

  const set = (k) => (e) => {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setF({ ...f, [k]: v });
    setErrors({ ...errors, [k]: undefined });
  };
  const age = useMemo(() => (f.dateOfBirth ? ageFromDob(f.dateOfBirth) : null), [f.dateOfBirth]);
  const category = categoryForAge(age);
  const plan = plans?.find((p) => p.id === f.planId);

  function validate(s) {
    const e = {};
    if (s === 0 && !plan) e.planId = 'Choose a plan';
    if (s === 1) {
      if (f.playerName.trim().length < 2) e.playerName = 'Enter the player’s full name';
      if (!f.dateOfBirth) e.dateOfBirth = 'Enter a date of birth';
      else if (age == null || age > 90 || f.dateOfBirth > today) e.dateOfBirth = 'Enter a valid date of birth';
      else if (age < 4) e.dateOfBirth = 'Players must be at least 4 years old';
    }
    if (s === 2) {
      if (!/^\+?[0-9\s()-]{8,18}$/.test(f.phone.trim())) e.phone = 'Enter a valid phone number';
      if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = 'Enter a valid email address';
      if (f.password.length < 8) e.password = 'Use at least 8 characters';
      if (!f.consent) e.consent = 'Required to register';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function next(e) {
    e.preventDefault();
    if (!validate(step)) return;
    if (step < 2) { setStep(step + 1); window.scrollTo(0, 0); return; }
    submit();
  }

  async function submit() {
    setBusy(true);
    setServerErr('');
    try {
      const payload = {
        ...f,
        guardianName: f.guardianName.trim() || undefined,
        medicalNotes: f.medicalNotes.trim() || undefined,
      };
      saveSession(await register(payload));
      setDone(true);
      window.scrollTo(0, 0);
    } catch (err) {
      setServerErr(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (done) return <section className="signup"><div className="signup-card"><Done playerName={f.playerName} /></div></section>;

  return (
    <section className="signup">
      <div className="signup-card">
        <AuthSwitch active="signup" />
        <div className="signup-head">
          <img src={crest} alt="" />
          <div>
            <span className="kicker">New player</span>
            <h1 className="display">Join Lansa.</h1>
          </div>
        </div>

        <ol className="stepper" aria-label="Sign-up progress">
          {STEPS.map((s, i) => (
            <li key={s} className={i < step ? 'is-done' : i === step ? 'is-current' : ''} aria-current={i === step ? 'step' : undefined}>
              <span className="stepper-dot">{i < step ? <Check size={14} /> : i + 1}</span>
              <span className="stepper-label">{s}</span>
            </li>
          ))}
        </ol>

        <form className="signup-form" onSubmit={next} noValidate>
          {step === 0 && (
            <fieldset>
              <legend>Choose a plan</legend>
              {plansErr && <div className="form-error" role="alert">{plansErr}</div>}
              <PlanPicker plans={plans} value={f.planId} onChange={set('planId')} />
              {errors.planId && <span className="field-error">{errors.planId}</span>}
            </fieldset>
          )}

          {step === 1 && (
            <fieldset>
              <legend>About the player</legend>
              <Field label="Player’s full name" error={errors.playerName}>
                <input value={f.playerName} onChange={set('playerName')} autoComplete="off" autoFocus />
              </Field>
              <Field label="Date of birth" error={errors.dateOfBirth}>
                <input type="date" value={f.dateOfBirth} onChange={set('dateOfBirth')} max={today} />
              </Field>
              {category && !errors.dateOfBirth && (
                <div className="squad-chip">Squad: <b>{SQUAD_BY_CATEGORY[category]}</b></div>
              )}
              <Field label="Medical notes (optional)" hint="Allergies, asthma, injuries — anything coaches should know.">
                <textarea rows={3} value={f.medicalNotes} onChange={set('medicalNotes')} maxLength={500} />
              </Field>
            </fieldset>
          )}

          {step === 2 && (
            <fieldset>
              <legend>Your account</legend>
              <Field label="Parent / guardian name" hint="Leave blank if the player is signing up themselves.">
                <input value={f.guardianName} onChange={set('guardianName')} autoComplete="name" autoFocus />
              </Field>
              <Field label="Phone number" hint="For confirmations — you can also log in with a code sent to this number." error={errors.phone}>
                <input type="tel" inputMode="tel" value={f.phone} onChange={set('phone')} autoComplete="tel" placeholder="+91" />
              </Field>
              <Field label="Email" hint="You can log in with your email and password too." error={errors.email}>
                <input type="email" inputMode="email" value={f.email} onChange={set('email')} autoComplete="email" autoCapitalize="none" />
              </Field>
              <Field label="Create a password" hint="At least 8 characters." error={errors.password}>
                <span className="pw">
                  <input type={showPw ? 'text' : 'password'} value={f.password} onChange={set('password')} autoComplete="new-password" />
                  <button type="button" onClick={() => setShowPw(!showPw)} aria-label={showPw ? 'Hide password' : 'Show password'}>
                    {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </span>
              </Field>

              <div className="checks">
                <Check2 checked={f.consent} onChange={set('consent')} error={errors.consent}>
                  I’m the player’s parent or guardian (or the player, aged 18+), and I agree to Lansa Football Academy storing these details to run the player’s membership.
                </Check2>
                <Check2 checked={f.photoConsent} onChange={set('photoConsent')}>
                  The academy may post photos and videos of the player on its website and social media. <span className="muted">(Optional)</span>
                </Check2>
              </div>

              <div className="summary">
                <div><span>Player</span><b>{f.playerName}</b></div>
                <div><span>Squad</span><b>{SQUAD_BY_CATEGORY[category]}</b></div>
                <div><span>Plan</span><b>{plan?.name} · {plan && formatDuration(plan)}</b></div>
                <div className="summary-total"><span>{plan?.price ? 'To pay' : 'Cost'}</span><b>{plan && formatPrice(plan.price)}</b></div>
                {plan?.price > 0 && <p>You’ll choose to pay online or at the academy on the next screen.</p>}
              </div>
              {serverErr && (
                <div className="form-error" role="alert">
                  {serverErr} {/already (exists|registered)/.test(serverErr) && <Link to="/login">Log in</Link>}
                </div>
              )}
            </fieldset>
          )}

          <div className="signup-nav">
            {step > 0 && (
              <button type="button" className="btn btn-line btn-lg" onClick={() => { setStep(step - 1); setServerErr(''); }}>
                <ArrowLeft size={18} /> Back
              </button>
            )}
            <button className="btn btn-gold btn-lg" disabled={busy || !plans}>
              {busy ? <><Loader2 className="spin" size={18} /> Creating account…</>
                : step < 2 ? <>Continue <ArrowRight size={18} /></>
                : <>Create account <Check size={18} /></>}
            </button>
          </div>
        </form>

        <p className="form-foot">Already have an account? <Link to="/login">Log in</Link></p>
      </div>
    </section>
  );
}
