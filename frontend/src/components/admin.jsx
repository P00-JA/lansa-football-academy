import React, { useEffect, useState } from 'react';
import { Copy, Loader2, X } from 'lucide-react';

// Small pieces shared by the admin tabs.

/** Today on the user's calendar (not UTC, which is still yesterday until 5:30 AM in India). */
export const todayISO = () => new Date().toLocaleDateString('en-CA');
export const waLink = (phone) => `https://wa.me/${String(phone || '').replace(/\D/g, '')}`;

/** Load data, with loading / error state and a reload function. */
export function useLoad(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const reload = () => {
    setState((s) => ({ ...s, loading: true }));
    return fn().then((data) => setState({ data, error: '', loading: false }), (e) => setState({ data: null, error: e.message, loading: false }));
  };
  useEffect(() => { reload(); }, deps);
  return { ...state, reload };
}

export function Segmented({ value, onChange, options }) {
  return (
    <div className="segmented" role="tablist">
      {options.map(([v, label]) => (
        <button key={v} type="button" role="tab" aria-selected={value === v} className={value === v ? 'is-on' : ''} onClick={() => onChange(v)}>{label}</button>
      ))}
    </div>
  );
}

export function Status({ children, tone = 'muted' }) {
  return <span className={`pill pill-${tone}`}>{children}</span>;
}

export function Loading({ state, empty, children }) {
  if (state.loading && !state.data) return <p className="muted dash-loading"><Loader2 className="spin" size={18} /> Loading…</p>;
  if (state.error) return <div className="form-error" role="alert">{state.error}</div>;
  if (state.data && state.data.length === 0) return <div className="admin-empty">{empty}</div>;
  return children;
}

export function TempPassword({ email, password, who = 'the staff member', onClose }) {
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard?.writeText(password).then(() => setCopied(true));
  return (
    <div className="temp-pw" role="status">
      <div className="admin-card-head">
        <b>Temporary password for {email}</b>
        <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
      </div>
      <code>{password}</code>
      <p className="muted small">Share it privately with {who}. It’s shown only once. They can change it under My account after logging in.</p>
      <button className="btn btn-line" onClick={copy}><Copy size={16} /> {copied ? 'Copied' : 'Copy'}</button>
    </div>
  );
}
