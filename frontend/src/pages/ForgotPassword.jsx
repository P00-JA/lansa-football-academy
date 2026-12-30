import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Loader2, MessageCircle, Phone } from 'lucide-react';
import crest from '../assets/crest.png';
import { authConfig, requestOtp, resetPassword, saveSession } from '../lib/api';
import { PasswordInput, useCountdown } from './Login';
import { useAcademy } from '../lib/academy';

export default function ForgotPassword() {
  const ACADEMY = useAcademy();
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useCountdown();
  const [otp, setOtp] = useState(null);
  useEffect(() => { authConfig().then((c) => setOtp(c.otp)).catch(() => setOtp(false)); }, []);

  async function send(e) {
    e?.preventDefault();
    setErr(''); setBusy(true);
    try {
      const r = await requestOtp(phone.trim(), 'RESET_PASSWORD');
      setSent(true); setLeft(r.resendInSeconds || 30);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }

  async function reset(e) {
    e.preventDefault();
    if (password.length < 8) { setErr('Use at least 8 characters for your new password.'); return; }
    setErr(''); setBusy(true);
    try {
      const s = await resetPassword(phone.trim(), code.trim(), password);
      saveSession(s);
      navigate(s.user.role === 'SUPERADMIN' ? '/admin' : '/dashboard');
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <section className="signup">
      <div className="signup-card">
        <div className="signup-head">
          <img src={crest} alt="" />
          <div>
            <span className="kicker">Forgot password</span>
            <h1 className="display">{otp ? 'Reset it by phone.' : 'We’ll reset it for you.'}</h1>
          </div>
        </div>

        {otp === null ? <p className="muted dash-loading"><Loader2 className="spin" size={18} /> Just a moment…</p> : !otp ? (
          <>
            <p className="muted">Message or call the academy. Once we’ve checked it’s you, we’ll give you a temporary password.</p>
            <div className="done-actions">
              <a className="btn btn-gold btn-lg btn-block" href={`${ACADEMY.whatsapp}?text=${encodeURIComponent('Hi, I’ve forgotten my Lansa Football Academy password.')}`} target="_blank" rel="noreferrer"><MessageCircle size={18} /> WhatsApp the academy</a>
              <a className="btn btn-line btn-lg btn-block" href={`tel:${ACADEMY.phone}`}><Phone size={18} /> Call the academy</a>
            </div>
          </>
        ) : !sent ? (
          <form className="form" onSubmit={send}>
            <p className="muted">Enter the phone number on your account and we’ll text you a 6-digit code.</p>
            <label>
              Phone number
              <input type="tel" inputMode="tel" autoComplete="tel" placeholder="+91 98765 43210" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={busy} required autoFocus />
            </label>
            {err && <div className="form-error" role="alert">{err}</div>}
            <button className="btn btn-gold btn-lg btn-block" disabled={busy}>
              {busy ? <><Loader2 className="spin" size={18} /> Sending…</> : <>Send code <ArrowRight size={18} /></>}
            </button>
          </form>
        ) : (
          <form className="form" onSubmit={reset}>
            <p className="muted">If <b>{phone}</b> is registered, we’ve sent it a code. <button type="button" className="link-btn" onClick={() => { setSent(false); setErr(''); }}>Change number</button></p>
            <label>
              6-digit code
              <input className="otp-input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} required autoFocus />
            </label>
            <label>
              New password
              <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
              <span className="field-hint">At least 8 characters.</span>
            </label>
            {err && <div className="form-error" role="alert">{err}</div>}
            <button className="btn btn-gold btn-lg btn-block" disabled={busy || code.length !== 6}>
              {busy ? <><Loader2 className="spin" size={18} /> Saving…</> : <>Set new password <Check size={18} /></>}
            </button>
            <button type="button" className="btn btn-line btn-block" onClick={send} disabled={busy || left > 0}>
              {left > 0 ? `Resend code in ${left}s` : 'Resend code'}
            </button>
          </form>
        )}

        <p className="form-foot">
          {otp && <>No phone number on your account? Please <a href={`tel:${ACADEMY.phone}`}>call the academy</a>.<br /></>}
          <Link to="/login"><ArrowLeft size={14} style={{ verticalAlign: '-2px' }} /> Back to log in</Link>
        </p>
      </div>
    </section>
  );
}
