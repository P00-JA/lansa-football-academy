import React, { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, Loader2, MessageCircle, PartyPopper, Phone } from 'lucide-react';
import crest from '../assets/crest.png';
import { getUser, submitEnquiry } from '../lib/api';
import { usePlans } from '../lib/plans';
import { Field } from '../components/form';
import { AuthSwitch } from './Login';
import { useAcademy } from '../lib/academy';

/** First step for every new player: ask for a call back. No account or payment yet. */
export default function Enquire() {
  const ACADEMY = useAcademy();
  const [params] = useSearchParams();
  const { plans } = usePlans();
  const [f, setF] = useState({ playerName: '', age: '', guardianName: '', phone: '', email: '', message: '', website: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [serverErr, setServerErr] = useState('');
  const [done, setDone] = useState(false);

  const planId = params.get('plan');
  // Members tapping a plan want to renew, not enquire.
  if (planId && getUser()?.role === 'STUDENT_PARENT') return <Navigate to={`/membership?plan=${planId}`} replace />;
  const plan = plans?.find((p) => p.id === planId);

  const set = (k) => (e) => {
    setF({ ...f, [k]: e.target.value });
    setErrors({ ...errors, [k]: undefined });
  };

  async function submit(e) {
    e.preventDefault();
    const er = {};
    const age = Number(f.age);
    if (f.playerName.trim().length < 2) er.playerName = 'Enter the player’s name';
    if (!Number.isInteger(age) || age < 4 || age > 90) er.age = 'Players must be at least 4 years old';
    if (!/^\+?[0-9\s()-]{8,18}$/.test(f.phone.trim())) er.phone = 'Enter a valid phone number';
    if (f.email.trim() && !/^\S+@\S+\.\S+$/.test(f.email.trim())) er.email = 'Enter a valid email address';
    setErrors(er);
    if (Object.keys(er).length) return;

    setBusy(true); setServerErr('');
    try {
      await submitEnquiry({
        playerName: f.playerName, age, phone: f.phone, guardianName: f.guardianName || undefined,
        email: f.email.trim() || undefined, message: f.message || undefined, planId: plan?.id, website: f.website || undefined,
      });
      setDone(true);
      window.scrollTo(0, 0);
    } catch (err) { setServerErr(err.message); } finally { setBusy(false); }
  }

  if (done) {
    const text = `Hi Lansa Football Academy, I’ve just sent a trial enquiry for ${f.playerName.trim()} (${f.age} yrs).`;
    return (
      <section className="signup"><div className="signup-card"><div className="signup-done">
        <span className="done-icon"><PartyPopper size={34} /></span>
        <span className="kicker">Enquiry received</span>
        <h1 className="display">We’ll call you <span className="gold">soon.</span></h1>
        <ol className="done-steps">
          <li className="is-done"><Check size={16} /> Your enquiry for {f.playerName.trim()} is with the academy</li>
          <li><span className="done-n">2</span><span>We call you back on <b>{f.phone}</b> to arrange a free trial.</span></li>
          <li><span className="done-n">3</span><span>After the trial, selected players get a link to complete their enrolment.</span></li>
        </ol>
        <div className="done-actions">
          <a className="btn btn-gold btn-lg btn-block" href={`${ACADEMY.whatsapp}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer"><MessageCircle size={18} /> Message us on WhatsApp</a>
          <a className="btn btn-line btn-lg btn-block" href={`tel:${ACADEMY.phone}`}><Phone size={18} /> Call the academy</a>
        </div>
      </div></div></section>
    );
  }

  return (
    <section className="signup">
      <div className="signup-card">
        <AuthSwitch active="signup" />
        <div className="signup-head">
          <img src={crest} alt="" />
          <div>
            <span className="kicker">New player</span>
            <h1 className="display">Book a free trial.</h1>
          </div>
        </div>
        <p className="muted">
          Leave your details and the academy will call you back. There’s nothing to pay now.
          {plan && !plan.isTrial && <> We’ll note that you’re interested in the <b className="gold">{plan.name}</b> plan.</>}
        </p>

        <form className="signup-form" onSubmit={submit} noValidate>
          <fieldset>
            <Field label="Player’s name" error={errors.playerName}>
              <input value={f.playerName} onChange={set('playerName')} autoComplete="off" maxLength={80} />
            </Field>
            <Field label="Player’s age" error={errors.age}>
              <input type="number" inputMode="numeric" min="4" max="90" value={f.age} onChange={set('age')} />
            </Field>
            <Field label="Parent / guardian name" hint="Leave blank if you’re the player and 18 or over.">
              <input value={f.guardianName} onChange={set('guardianName')} autoComplete="name" maxLength={80} />
            </Field>
            <Field label="Phone / WhatsApp number" hint="We’ll call you on this number." error={errors.phone}>
              <input type="tel" inputMode="tel" value={f.phone} onChange={set('phone')} autoComplete="tel" placeholder="+91" />
            </Field>
            <Field label="Email (optional)" error={errors.email}>
              <input type="email" inputMode="email" value={f.email} onChange={set('email')} autoComplete="email" autoCapitalize="none" />
            </Field>
            <Field label="Anything we should know? (optional)">
              <textarea rows={3} value={f.message} onChange={set('message')} maxLength={500} />
            </Field>
            {/* Hidden from people and screen readers; catches simple spam bots. */}
            <input style={{ position: 'absolute', left: '-9999px', width: 1 }} name="website" tabIndex={-1} aria-hidden="true" autoComplete="off" value={f.website} onChange={set('website')} />
            <p className="muted small">We use these details only to contact you about joining the academy. <a className="gold" href="/privacy" target="_blank" rel="noreferrer">Privacy</a></p>
            {serverErr && <div className="form-error" role="alert">{serverErr}</div>}
          </fieldset>
          <div className="signup-nav">
            <button className="btn btn-gold btn-lg" disabled={busy}>
              {busy ? <><Loader2 className="spin" size={18} /> Sending…</> : <>Request a call back <ArrowRight size={18} /></>}
            </button>
          </div>
        </form>
        <p className="form-foot">Already a member? <Link to="/login">Log in</Link></p>
      </div>
    </section>
  );
}
