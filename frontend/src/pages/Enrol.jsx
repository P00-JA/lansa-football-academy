import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, Loader2, MessageCircle, Phone } from 'lucide-react';
import crest from '../assets/crest.png';
import { formatPrice } from '../data';
import { clearSession, enrol, fetchInvite, login, saveSession } from '../lib/api';
import { formatDuration } from '../lib/plans';
import { EMPTY_PLAYER, PlayerFields, checkPlayer, playerPayload } from '../components/form';
import { useAcademy } from '../lib/academy';

/** Opened from the private link the academy sends to a selected player. */
export default function Enrol() {
  const ACADEMY = useAcademy();
  const { token } = useParams();
  const navigate = useNavigate();
  const [invite, setInvite] = useState(null);
  const [loadErr, setLoadErr] = useState('');
  const [f, setF] = useState(EMPTY_PLAYER);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    fetchInvite(token).then((i) => {
      setInvite(i);
      setF((x) => ({ ...x, playerName: i.playerName, guardianName: i.guardianName || '', phone: i.phone, email: i.email || '' }));
    }).catch((e) => setLoadErr(e.message));
  }, [token]);

  async function submit(e) {
    e.preventDefault();
    const er = checkPlayer(f, { password: true });
    setErrors(er);
    if (Object.keys(er).length) { setErr('Please check the highlighted details.'); return; }
    setBusy(true); setErr('');
    try {
      await enrol(token, { ...playerPayload(f), password: f.password });
    } catch (e) { setErr(e.message); setBusy(false); return; }
    clearSession();
    try {
      saveSession(await login(f.email.trim(), f.password));
      navigate('/dashboard', { replace: true });
    } catch { navigate('/login', { replace: true }); }
  }

  if (loadErr) {
    return (
      <section className="signup"><div className="signup-card">
        <span className="kicker">Enrolment</span>
        <h1 className="display">This link can’t be used.</h1>
        <p className="muted">{loadErr}</p>
        <div className="done-actions">
          <a className="btn btn-gold btn-lg btn-block" href={ACADEMY.whatsapp} target="_blank" rel="noreferrer"><MessageCircle size={18} /> WhatsApp the academy</a>
          <a className="btn btn-line btn-lg btn-block" href={`tel:${ACADEMY.phone}`}><Phone size={18} /> Call the academy</a>
        </div>
      </div></section>
    );
  }

  return (
    <section className="signup">
      <div className="signup-card">
        <div className="signup-head">
          <img src={crest} alt="" />
          <div>
            <span className="kicker">Selected to join</span>
            <h1 className="display">Complete your enrolment.</h1>
          </div>
        </div>
        {!invite ? <p className="muted dash-loading"><Loader2 className="spin" size={18} /> Loading…</p> : (
          <form className="signup-form" onSubmit={submit} noValidate>
            <div className="summary">
              <div><span>Plan</span><b>{invite.plan.name} · {formatDuration(invite.plan)}</b></div>
              <div className="summary-total"><span>Fee</span><b>{formatPrice(invite.plan.price)}</b></div>
              <p>You’ll see how to pay after enrolling.</p>
            </div>
            <fieldset>
              <PlayerFields f={f} setF={setF} errors={errors} setErrors={setErrors} />
              {err && <div className="form-error" role="alert">{err}</div>}
            </fieldset>
            <div className="signup-nav">
              <button className="btn btn-gold btn-lg" disabled={busy}>
                {busy ? <><Loader2 className="spin" size={18} /> Enrolling…</> : <>Join the academy <Check size={18} /></>}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
