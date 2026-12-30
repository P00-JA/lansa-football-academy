import React, { useEffect, useState } from 'react';
import { Check, Clock, Copy, Loader2, Smartphone } from 'lucide-react';
import { claimPayment } from '../lib/api';
import { formatPrice } from '../data';

/** Opens any UPI app with the academy, amount and note filled in. */
export function upiLink(upi, amount, note) {
  const q = [['pa', upi.id], ['pn', upi.name], ['am', amount && Number(amount).toFixed(2)], ['cu', 'INR'], ['tn', note]];
  return `upi://pay?${q.filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;
}

/** The academy's own QR picture if there is one, otherwise a QR made from the UPI ID with the amount filled in. */
export function UpiQr({ upi, amount, note }) {
  const [src, setSrc] = useState(upi.qr || '');
  useEffect(() => {
    if (upi.qr) { setSrc(upi.qr); return undefined; }
    let alive = true;
    import('qrcode')
      .then((m) => (m.default || m).toDataURL(upiLink(upi, amount, note), { width: 440, margin: 2 }))
      .then((s) => alive && setSrc(s), () => alive && setSrc(''));
    return () => { alive = false; };
  }, [upi.id, upi.name, upi.qr, amount, note]);
  return src ? <img className="upi-qr" src={src} alt={`UPI QR code to pay ${upi.name}`} /> : null;
}

/** Pay by UPI, then send the reference number. The academy checks it before the fee shows as paid. */
export default function PayUpi({ fee, upi, onSent }) {
  const [ref, setRef] = useState('');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);

  if (fee.claimedRef && !editing) {
    return (
      <div className="upi-box">
        <p><Clock size={16} /> <b>We’re checking your payment.</b></p>
        <p className="muted">Reference {fee.claimedRef}. This will show as paid once the academy confirms it.</p>
        <button type="button" className="link-btn" onClick={() => { setRef(fee.claimedRef); setEditing(true); }}>Wrong reference number?</button>
      </div>
    );
  }

  async function send(e) {
    e.preventDefault();
    setBusy(true); setErr('');
    try { await claimPayment(fee.id, ref); await onSent?.(); setEditing(false); }
    catch (x) { setErr(x.message); } finally { setBusy(false); }
  }

  const note = `${fee.plan} plan`;
  return (
    <div className="upi-box">
      {fee.claimRejectedRef && <p className="form-error" role="alert">We couldn’t find a payment with reference {fee.claimRejectedRef}. If you’ve already paid, don’t pay again: check the number in your UPI app and enter it below.</p>}
      <p><b>1. Pay {formatPrice(fee.amount)} by UPI</b></p>
      <UpiQr upi={upi} amount={fee.amount} note={note} />
      {upi.id && (
        <>
          <p className="upi-id"><span>{upi.id}</span>
            <button type="button" className="link-btn" onClick={() => navigator.clipboard?.writeText(upi.id).then(() => setCopied(true))}><Copy size={14} /> {copied ? 'Copied' : 'Copy'}</button>
          </p>
          <a className="btn btn-line btn-block upi-app" href={upiLink(upi, fee.amount, note)}><Smartphone size={16} /> Open my UPI app</a>
        </>
      )}
      <p className="muted">Check that the name shown in your app is <b>{upi.name}</b>.</p>
      <form onSubmit={send}>
        <label className="field">
          <span className="field-label">2. Enter the UPI reference number</span>
          <input value={ref} onChange={(e) => setRef(e.target.value)} autoComplete="off" maxLength={40} placeholder="Usually 12 digits" required />
        </label>
        {err && <div className="form-error" role="alert">{err}</div>}
        <button className="btn btn-gold btn-block" disabled={busy}>{busy ? <Loader2 className="spin" size={16} /> : <Check size={16} />} I’ve paid</button>
      </form>
    </div>
  );
}
