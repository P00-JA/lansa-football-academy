import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ShieldCheck, Loader2, Eye, EyeOff, ArrowRight, Mail, Smartphone } from 'lucide-react';
import crest from '../assets/crest.png';
import { authConfig, login, otpLogin, requestOtp, saveSession } from '../lib/api';
import { PitchLines } from '../components/ui';

/** Sign up / Log in switch shown at the top of both pages. */
export function AuthSwitch({ active }) {
  return (
    <div className="auth-switch" role="tablist" aria-label="Account">
      <Link to="/enquire" role="tab" aria-selected={active === 'signup'} className={active === 'signup' ? 'is-on' : ''}>I’m new — enquire</Link>
      <Link to="/login" role="tab" aria-selected={active === 'login'} className={active === 'login' ? 'is-on' : ''}>I have an account</Link>
    </div>
  );
}

export function PasswordInput({ value, onChange, autoComplete = 'current-password' }) {
  const [show, setShow] = useState(false);
  return (
    <span className="pw">
      <input type={show ? 'text' : 'password'} autoComplete={autoComplete} value={value} onChange={onChange} required />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </span>
  );
}

/** Countdown for "Resend code". */
export function useCountdown() {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return [left, setLeft];
}

function EmailLogin({ onSession }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setErr(''); setBusy(true);
    try { onSession(await login(email.trim(), password)); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <form className="form" onSubmit={submit}>
      <label>
        Email or phone number
        <input type="text" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </label>
      <label>
        <span className="label-row">Password <Link to="/forgot-password">Forgot password?</Link></span>
        <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      {err && <div className="form-error" role="alert">{err}</div>}
      <button className="btn btn-gold btn-lg btn-block" disabled={busy}>
        {busy ? <><Loader2 className="spin" size={18} /> Logging in…</> : <>Log in <ShieldCheck size={18} /></>}
      </button>
    </form>
  );
}

function PhoneLogin({ onSession }) {
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useCountdown();

  async function send(e) {
    e?.preventDefault();
    setErr(''); setBusy(true);
    try {
      const r = await requestOtp(phone.trim(), 'LOGIN');
      setSent(true); setLeft(r.resendInSeconds || 30);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }

  async function verify(e) {
    e.preventDefault();
    setErr(''); setBusy(true);
    try { onSession(await otpLogin(phone.trim(), code.trim())); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }

  if (!sent) {
    return (
      <form className="form" onSubmit={send}>
        <label>
          Phone number
          <input type="tel" inputMode="tel" autoComplete="tel" placeholder="+91 98765 43210" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={busy} required />
        </label>
        {err && <div className="form-error" role="alert">{err}</div>}
        <button className="btn btn-gold btn-lg btn-block" disabled={busy}>
          {busy ? <><Loader2 className="spin" size={18} /> Sending…</> : <>Send code <ArrowRight size={18} /></>}
        </button>
      </form>
    );
  }

  return (
    <form className="form" onSubmit={verify}>
      <p className="muted">If <b>{phone}</b> is registered, we’ve sent it a 6-digit code. <button type="button" className="link-btn" onClick={() => { setSent(false); setCode(''); setErr(''); }}>Change number</button></p>
      <label>
        6-digit code
        <input className="otp-input" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus required />
      </label>
      {err && <div className="form-error" role="alert">{err}</div>}
      <button className="btn btn-gold btn-lg btn-block" disabled={busy || code.length !== 6}>
        {busy ? <><Loader2 className="spin" size={18} /> Checking…</> : <>Log in <ShieldCheck size={18} /></>}
      </button>
      <button type="button" className="btn btn-line btn-block" onClick={send} disabled={busy || left > 0}>
        {left > 0 ? `Resend code in ${left}s` : 'Resend code'}
      </button>
    </form>
  );
}

export default function Login() {
  const [method, setMethod] = useState('email');
  const [otp, setOtp] = useState(false); // phone codes need a paid SMS provider, so they're off unless one is set up
  useEffect(() => { authConfig().then((c) => setOtp(c.otp)).catch(() => {}); }, []);
  const navigate = useNavigate();
  const onSession = (s) => { saveSession(s); navigate({ SUPERADMIN: '/admin', HEADCOACH: '/coach', COACH: '/coach' }[s.user.role] || '/dashboard'); };

  return (
    <section className="login">
      <div className="login-side pinstripe">
        <PitchLines className="login-pitch" />
        <img src={crest} alt="Lansa Football Academy crest" />
        <h2 className="display">The <span className="gold">dressing room.</span></h2>
        <p>Players, parents and staff — sign in to see fees, progress, reviews and the leaderboard.</p>
      </div>
      <div className="login-main">
        <div className="form">
          <AuthSwitch active="login" />
          <img className="form-crest" src={crest} alt="" />
          <span className="kicker">Already registered</span>
          <h1 className="display">Log in.</h1>

          {otp && <div className="method-tabs" role="tablist" aria-label="Log in with">
            <button type="button" role="tab" aria-selected={method === 'email'} className={method === 'email' ? 'is-on' : ''} onClick={() => setMethod('email')}><Mail size={16} /> Password</button>
            <button type="button" role="tab" aria-selected={method === 'phone'} className={method === 'phone' ? 'is-on' : ''} onClick={() => setMethod('phone')}><Smartphone size={16} /> Phone code</button>
          </div>}

          {method === 'email' ? <EmailLogin onSession={onSession} /> : <PhoneLogin onSession={onSession} />}

          <div className="new-here">
            <div>
              <b>First time here?</b>
              <span>Ask for a free trial and the academy will call you back.</span>
            </div>
            <Link className="btn btn-line btn-block" to="/enquire">Book a free trial <ArrowRight size={18} /></Link>
          </div>
        </div>
      </div>
    </section>
  );
}
