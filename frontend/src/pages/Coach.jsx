import React, { useEffect, useMemo, useState } from 'react';
import { Navigate, Link } from 'react-router-dom';
import {
  ClipboardCheck, Users, CalendarDays, Images, UserCog, Check, X, Loader2, ChevronLeft, ChevronRight, Phone, HeartPulse,
  Plus, Star, Trophy, Trash2, Pencil, MapPin, Clock, Camera, CameraOff, Upload, Search, ArrowLeft, LayoutDashboard, IdCard,
} from 'lucide-react';
import { coach, fetchMatches, fetchGallery, getUser } from '../lib/api';
import { formatDate } from '../lib/plans';
import { SQUAD_BY_CATEGORY } from '../data';
import { Kicker } from '../components/ui';
import MyCoachProfile from '../components/CoachProfile';

const CATS = ['AGE_4_9', 'AGE_10_15', 'AGE_16_18', 'AGE_19_PLUS'];
const SHORT = { AGE_4_9: '4–9', AGE_10_15: '10–15', AGE_16_18: '16–18', AGE_19_PLUS: '19+' };
const STATUS = {
  active: ['Active', 'ok'], upcoming: ['Starts soon', 'warn'], pending: ['Awaiting confirmation', 'warn'], expired: ['Plan ended', 'muted'],
};
const ROLE_LABEL = { SUPERADMIN: 'Super Admin', HEADCOACH: 'Head Coach', COACH: 'Coach' };
const MARK_NOTES = ['Training effort', 'Goal', 'Assist', 'Clean sheet', 'Player of the match', 'Discipline'];

const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local time
const shiftDay = (d, n) => { const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() + n); return x.toLocaleDateString('en-CA'); };
const prettyDay = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const dateTime = (d) => new Date(d).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const thumb = (url, w = 600) => url.replace('/upload/', `/upload/c_fill,w_${w},h_${w},q_auto,f_auto/`);

function Pill({ children, tone = 'muted' }) { return <span className={`pill pill-${tone}`}>{children}</span>; }
function Loading() { return <p className="muted dash-loading"><Loader2 className="spin" size={18} /> Loading…</p>; }
function Empty({ children }) { return <div className="admin-empty">{children}</div>; }

function useLoad(fn, deps) {
  const [s, set] = useState({ data: null, error: '', loading: true });
  const reload = () => {
    set((x) => ({ ...x, loading: true, error: '' }));
    return fn().then((data) => set({ data, error: '', loading: false })).catch((e) => set({ data: null, error: e.message, loading: false }));
  };
  useEffect(() => { reload(); }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return [s, reload, (data) => set((x) => ({ ...x, data }))];
}

function SquadPicker({ categories, value, onChange }) {
  return (
    <div className="squad-pick" role="group" aria-label="Squad">
      {categories.map((c) => (
        <button key={c} className={c === value ? 'is-on' : ''} onClick={() => onChange(c)}>
          <b>{SHORT[c]}</b><span>{SQUAD_BY_CATEGORY[c].split(' · ')[0]}</span>
        </button>
      ))}
    </div>
  );
}

function NoSquads() {
  return <Empty>No squads are assigned to you yet. Ask the head coach or admin to assign your squads.</Empty>;
}

/* ================================================================ Attendance */
function AttendanceTab({ category }) {
  const [date, setDate] = useState(today());
  const [sheet, reload, setSheet] = useLoad(() => coach.attendance(category, date), [category, date]);
  const [marks, setMarks] = useState({});
  const [showAll, setShowAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!sheet.data) return;
    setMarks(Object.fromEntries(sheet.data.players.filter((p) => p.present !== null).map((p) => [p.id, p.present])));
    setMsg('');
  }, [sheet.data]);

  const players = (sheet.data?.players || []).filter((p) => showAll || p.active || p.present !== null);
  const hidden = (sheet.data?.players.length || 0) - players.length;
  const marked = players.filter((p) => p.id in marks).length;
  const present = players.filter((p) => marks[p.id] === true).length;
  const changed = sheet.data && players.some((p) => (p.id in marks ? marks[p.id] : null) !== p.present);

  async function save() {
    setBusy(true); setMsg('');
    try {
      const records = players.filter((p) => p.id in marks).map((p) => ({ studentId: p.id, present: marks[p.id] }));
      setSheet(await coach.saveAttendance({ category, date, records }));
      setMsg('Attendance saved');
    } catch (e) { setMsg(e.message); }
    setBusy(false);
  }

  return (
    <div className="coach-pane">
      <div className="day-pick">
        <button className="icon-round" onClick={() => setDate(shiftDay(date, -1))} aria-label="Previous day"><ChevronLeft size={18} /></button>
        <label>
          <b>{date === today() ? 'Today' : prettyDay(date)}</b>
          <input type="date" value={date} max={today()} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Training date" />
        </label>
        <button className="icon-round" onClick={() => setDate(shiftDay(date, 1))} disabled={date >= today()} aria-label="Next day"><ChevronRight size={18} /></button>
      </div>

      {sheet.loading && !sheet.data && <Loading />}
      {sheet.error && <div className="form-error" role="alert">{sheet.error}</div>}

      {sheet.data && (
        <>
          <div className="att-bar">
            <span className="muted small">
              {sheet.data.saved ? `Saved by ${sheet.data.savedBy || 'staff'} · ${new Date(sheet.data.savedAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : 'Not taken yet'}
            </span>
            {players.length > 0 && (
              <button className="btn btn-line" onClick={() => setMarks(Object.fromEntries(players.map((p) => [p.id, true])))}>
                <Check size={16} /> All present
              </button>
            )}
          </div>

          {players.length === 0 && <Empty>No active members in this squad on {prettyDay(date)}.</Empty>}
          <ul className="att-list">
            {players.map((p) => (
              <li key={p.id} className={p.id in marks ? (marks[p.id] ? 'is-in' : 'is-out') : ''}>
                <span className="att-name">
                  <b>{p.name}</b>
                  {!p.active && <small>{STATUS[p.status]?.[0] || 'Not a member that day'}</small>}
                </span>
                <span className="att-toggle">
                  <button className={marks[p.id] === true ? 'is-on in' : ''} onClick={() => setMarks({ ...marks, [p.id]: true })} aria-label={`${p.name} present`}><Check size={18} /></button>
                  <button className={marks[p.id] === false ? 'is-on out' : ''} onClick={() => setMarks({ ...marks, [p.id]: false })} aria-label={`${p.name} absent`}><X size={18} /></button>
                </span>
              </li>
            ))}
          </ul>
          {hidden > 0 && !showAll && (
            <button className="text-btn" onClick={() => setShowAll(true)}>Show {hidden} more (trial / not yet started)</button>
          )}

          {players.length > 0 && (
            <div className="sticky-save">
              <span><b>{present}</b> present · {marked - present} absent{marked < players.length ? ` · ${players.length - marked} not marked` : ''}</span>
              <button className="btn btn-gold" disabled={busy || !marked || !changed} onClick={save}>
                {busy ? <Loader2 className="spin" size={18} /> : <Check size={18} />} {sheet.data.saved ? 'Update' : 'Save'}
              </button>
            </div>
          )}
          {msg && <p className={msg === 'Attendance saved' ? 'form-ok' : 'form-error'} role="status">{msg}</p>}
        </>
      )}
    </div>
  );
}

/* ================================================================ Players */
function PlayersTab({ category, me, matches }) {
  const [list, reload] = useLoad(() => coach.players(category), [category]);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const rows = (list.data || [])
    .filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (b.marks - a.marks) || a.name.localeCompare(b.name));

  return (
    <div className="coach-pane">
      <label className="search">
        <Search size={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search players" />
      </label>
      {list.loading && !list.data && <Loading />}
      {list.error && <div className="form-error" role="alert">{list.error}</div>}
      {list.data && rows.length === 0 && <Empty>{q ? 'No players match that name.' : 'No players in this squad yet.'}</Empty>}
      <p className="muted small">Sorted by leaderboard marks. Tap a player to add marks or a review.</p>
      <ul className="player-list">
        {rows.map((p) => (
          <li key={p.id}>
            <button onClick={() => setOpen(p.id)}>
              <span className={`rank ${p.rank && p.rank <= 3 ? `top-${p.rank}` : ''}`}>{p.rank ?? '–'}</span>
              <span className="player-main">
                <b>{p.name} {p.medicalNotes && <HeartPulse size={14} className="med" aria-label="Has medical notes" />}</b>
                <small>
                  {p.age != null ? `${p.age} yrs · ` : ''}
                  {p.attendance.total ? `${Math.round((p.attendance.present / p.attendance.total) * 100)}% attendance` : 'No attendance yet'}
                </small>
              </span>
              <span className="player-stats">
                <b>{p.marks}<small> pts</small></b>
                <small>{p.rating != null ? `★ ${p.rating}/10` : (STATUS[p.status] && p.status !== 'active' ? STATUS[p.status][0] : 'No review')}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {open && <PlayerSheet id={open} me={me} matches={matches} onClose={() => setOpen(null)} onChange={reload} />}
    </div>
  );
}

function PlayerSheet({ id, me, matches, onClose, onChange }) {
  const [p, reload] = useLoad(() => coach.player(id), [id]);
  const [mode, setMode] = useState(null); // 'marks' | 'review'
  const lead = me.role === 'SUPERADMIN' || me.role === 'HEADCOACH';

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [onClose]);

  const done = () => { setMode(null); reload(); onChange(); };
  async function remove(kind, entryId) {
    if (!window.confirm(`Remove this ${kind === 'mark' ? 'mark' : 'review'}?`)) return;
    try {
      await (kind === 'mark' ? coach.removeMarks(entryId) : coach.removeReview(entryId));
      done();
    } catch (e) { window.alert(e.message); }
  }
  const canRemove = (x) => lead || (x.byMe && Date.now() - new Date(x.createdAt) < 864e5);
  const d = p.data;

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={d?.name || 'Player'} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <button className="icon-round" onClick={onClose} aria-label="Close"><ArrowLeft size={18} /></button>
          {d && (
            <div>
              <b className="sheet-title">{d.name}</b>
              <span className="muted small">{SQUAD_BY_CATEGORY[d.ageCategory]}{d.age != null ? ` · ${d.age} yrs` : ''}</span>
            </div>
          )}
        </div>
        {p.loading && !d && <Loading />}
        {p.error && <div className="form-error">{p.error}</div>}
        {d && (
          <div className="sheet-body">
            <div className="admin-badges">
              <Pill tone={STATUS[d.status]?.[1]}>{STATUS[d.status]?.[0] || 'No plan'}</Pill>
              {d.plan && <span className="muted small">{d.plan}{d.endsAt ? ` · until ${formatDate(d.endsAt)}` : ''}</span>}
              <span className="admin-consent">{d.photoConsent ? <><Camera size={14} /> Photos OK</> : <><CameraOff size={14} /> No photos</>}</span>
            </div>
            {d.medicalNotes && <div className="admin-note"><HeartPulse size={16} /> {d.medicalNotes}</div>}

            <div className="sheet-stats">
              <div><Trophy size={18} /><b>{d.marksTotal}</b><span>Marks</span></div>
              <div><Star size={18} /><b>{d.reviews[0] ? `${d.reviews[0].rating}/10` : '–'}</b><span>Latest rating</span></div>
              <div><ClipboardCheck size={18} /><b>{d.attendance.total ? `${d.attendance.present}/${d.attendance.total}` : '–'}</b><span>Sessions</span></div>
            </div>

            {d.phone && (
              <a className="btn btn-line btn-block" href={`tel:${d.phone}`}><Phone size={16} /> Call {d.guardianName ? `${d.guardianName.split(' ')[0]} (parent)` : d.name.split(' ')[0]}</a>
            )}

            {!mode && (
              <div className="input-pair">
                <button className="btn btn-gold" onClick={() => setMode('marks')}><Trophy size={16} /> Add marks</button>
                <button className="btn btn-gold" onClick={() => setMode('review')}><Star size={16} /> Write review</button>
              </div>
            )}
            {mode === 'marks' && <MarksForm studentId={d.id} onDone={done} onCancel={() => setMode(null)} />}
            {mode === 'review' && <ReviewForm studentId={d.id} matches={matches} onDone={done} onCancel={() => setMode(null)} />}

            <h3 className="sheet-h">Reviews</h3>
            {d.reviews.length === 0 && <p className="muted small">No reviews yet.</p>}
            <ul className="history">
              {d.reviews.map((r) => (
                <li key={r.id}>
                  <span className="history-score">{r.rating}<small>/10</small></span>
                  <span className="history-main">
                    {r.comment && <span>“{r.comment}”</span>}
                    <small>{r.by} · {formatDate(r.createdAt)}{r.match ? ` · ${r.match}` : ''}</small>
                  </span>
                  {canRemove(r) && <button className="icon-btn" onClick={() => remove('review', r.id)} aria-label="Remove review"><Trash2 size={16} /></button>}
                </li>
              ))}
            </ul>

            <h3 className="sheet-h">Marks</h3>
            {d.marks.length === 0 && <p className="muted small">No marks yet.</p>}
            <ul className="history">
              {d.marks.map((m) => (
                <li key={m.id}>
                  <span className="history-score">+{m.marks}</span>
                  <span className="history-main">
                    <span>{m.note || 'Marks'}</span>
                    <small>{m.by} · {formatDate(m.createdAt)}</small>
                  </span>
                  {canRemove(m) && <button className="icon-btn" onClick={() => remove('mark', m.id)} aria-label="Remove marks"><Trash2 size={16} /></button>}
                </li>
              ))}
            </ul>

            {d.attendance.recent.length > 0 && (
              <>
                <h3 className="sheet-h">Recent sessions</h3>
                <div className="att-dots">
                  {d.attendance.recent.slice().reverse().map((a) => (
                    <span key={a.date} className={a.present ? 'in' : 'out'} title={`${formatDate(a.date)}: ${a.present ? 'present' : 'absent'}`}>
                      {new Date(a.date).getUTCDate()}
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function MarksForm({ studentId, onDone, onCancel }) {
  const [marks, setMarks] = useState(2);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr('');
    try { await coach.addMarks({ studentId, marks, note: note || undefined }); onDone(); } catch (x) { setErr(x.message); setBusy(false); }
  }
  return (
    <form className="admin-panel" onSubmit={submit}>
      <span className="field-label">Marks (1–10)</span>
      <div className="num-pick">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
          <button type="button" key={n} className={n === marks ? 'is-on' : ''} onClick={() => setMarks(n)}>+{n}</button>
        ))}
      </div>
      <span className="field-label">Reason (optional)</span>
      <div className="chip-row">
        {MARK_NOTES.map((n) => <button type="button" key={n} className={note === n ? 'is-on' : ''} onClick={() => setNote(note === n ? '' : n)}>{n}</button>)}
      </div>
      <input value={note} onChange={(e) => setNote(e.target.value.slice(0, 60))} placeholder="Or type a reason" />
      {err && <div className="form-error">{err}</div>}
      <div className="admin-panel-actions">
        <button type="button" className="btn btn-line" onClick={onCancel}>Cancel</button>
        <button className="btn btn-gold" disabled={busy}>{busy ? <Loader2 className="spin" size={16} /> : <Plus size={16} />} Add +{marks}</button>
      </div>
    </form>
  );
}

function ReviewForm({ studentId, matches, onDone, onCancel }) {
  const [rating, setRating] = useState(null);
  const [comment, setComment] = useState('');
  const [matchId, setMatchId] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const recent = (matches || []).filter((m) => new Date(m.matchDate) <= new Date()).slice(-10).reverse();
  async function submit(e) {
    e.preventDefault();
    if (rating == null) { setErr('Pick a rating from 0 to 10'); return; }
    setBusy(true); setErr('');
    try { await coach.addReview({ studentId, rating, comment: comment || undefined, matchId: matchId || undefined }); onDone(); } catch (x) { setErr(x.message); setBusy(false); }
  }
  return (
    <form className="admin-panel" onSubmit={submit}>
      <span className="field-label">Rating (0–10)</span>
      <div className="num-pick is-rating">
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
          <button type="button" key={n} className={n === rating ? 'is-on' : ''} onClick={() => setRating(n)}>{n}</button>
        ))}
      </div>
      <label className="field">
        <span className="field-label">Comment for the parent (optional)</span>
        <textarea rows={3} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={600} placeholder="What went well, what to work on" />
      </label>
      {recent.length > 0 && (
        <label className="field">
          <span className="field-label">For a match (optional)</span>
          <select value={matchId} onChange={(e) => setMatchId(e.target.value)}>
            <option value="">Training / general</option>
            {recent.map((m) => <option key={m.id} value={m.id}>{formatDate(m.matchDate)} · vs {m.opponent}</option>)}
          </select>
        </label>
      )}
      {err && <div className="form-error">{err}</div>}
      <div className="admin-panel-actions">
        <button type="button" className="btn btn-line" onClick={onCancel}>Cancel</button>
        <button className="btn btn-gold" disabled={busy}>{busy ? <Loader2 className="spin" size={16} /> : <Check size={16} />} Save review</button>
      </div>
    </form>
  );
}

/* ================================================================ Matches */
const toLocalInput = (iso) => { const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

function MatchForm({ initial, categories, onSaved, onCancel }) {
  const [f, setF] = useState(initial
    ? { title: initial.title, opponent: initial.opponent, venue: initial.venue, matchDate: toLocalInput(initial.matchDate), category: initial.category || '', details: initial.details || '', isHome: initial.isHome !== false }
    : { title: '', opponent: '', venue: '', matchDate: '', category: '', details: '', isHome: true });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr('');
    const body = { ...f, matchDate: f.matchDate ? new Date(f.matchDate).toISOString() : '', category: f.category || null, details: f.details || undefined };
    try {
      await (initial ? coach.updateMatch(initial.id, body) : coach.createMatch(body));
      onSaved();
    } catch (x) { setErr(x.message); setBusy(false); }
  }
  return (
    <form className="admin-panel" onSubmit={submit}>
      <label className="field"><span className="field-label">Match name</span><input value={f.title} onChange={set('title')} placeholder="e.g. U-15 Friendly" required /></label>
      <div className="form-row">
        <label className="field"><span className="field-label">Opponent</span><input value={f.opponent} onChange={set('opponent')} required /></label>
        <label className="field">
          <span className="field-label">Squad</span>
          <select value={f.category} onChange={set('category')}>
            <option value="">All / mixed</option>
            {categories.map((c) => <option key={c} value={c}>{SQUAD_BY_CATEGORY[c]}</option>)}
          </select>
        </label>
      </div>
      <div className="segmented">
        <button type="button" className={f.isHome ? 'is-on' : ''} onClick={() => setF({ ...f, isHome: true })}>Home</button>
        <button type="button" className={!f.isHome ? 'is-on' : ''} onClick={() => setF({ ...f, isHome: false })}>Away</button>
      </div>
      <div className="form-row">
        <label className="field"><span className="field-label">Date & kick-off</span><input type="datetime-local" value={f.matchDate} onChange={set('matchDate')} required /></label>
        <label className="field"><span className="field-label">Venue</span><input value={f.venue} onChange={set('venue')} required /></label>
      </div>
      <label className="field">
        <span className="field-label">Details for parents (optional)</span>
        <textarea rows={2} value={f.details} onChange={set('details')} maxLength={600} placeholder="Reporting time, kit, transport…" />
      </label>
      {err && <div className="form-error">{err}</div>}
      <div className="admin-panel-actions">
        <button type="button" className="btn btn-line" onClick={onCancel}>Cancel</button>
        <button className="btn btn-gold" disabled={busy}>{busy ? <Loader2 className="spin" size={16} /> : <Check size={16} />} {initial ? 'Save changes' : 'Add match'}</button>
      </div>
    </form>
  );
}

function Stepper({ label, value, onChange }) {
  return (
    <div className="stepper">
      <span>{label}</span>
      <div>
        <button type="button" onClick={() => onChange(Math.max(0, value - 1))} aria-label={`${label} minus one`}>−</button>
        <b>{value}</b>
        <button type="button" onClick={() => onChange(Math.min(99, value + 1))} aria-label={`${label} plus one`}>+</button>
      </div>
    </div>
  );
}

/** Live score or final result: score, scorers, player of the match, short report. */
function ResultForm({ matchId, onSaved, onCancel }) {
  const [m] = useLoad(() => coach.match(matchId), [matchId]);
  const [squad, setSquad] = useState([]);
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!m.data) return;
    const d = m.data;
    setF({
      status: d.status === 'SCHEDULED' ? 'FINISHED' : d.status,
      our: d.ourScore ?? 0, their: d.theirScore ?? 0, isHome: d.isHome !== false,
      goals: d.goals.map((g) => ({ studentId: g.studentId || '', name: g.studentId ? '' : g.name, minute: g.minute ?? '', penalty: g.penalty })),
      motm: d.motmStudentId || '', summary: d.summary || '',
    });
    coach.players(d.category || undefined).then((list) => setSquad(list.filter((p) => p.status !== 'pending'))).catch(() => setSquad([]));
  }, [m.data]);

  if (m.error) return <div className="form-error">{m.error}</div>;
  if (m.loading || !f) return <Loading />;

  const setOur = (n) => {
    const goals = f.goals.slice(0, n);
    while (goals.length < n) goals.push({ studentId: '', name: '', minute: '', penalty: false });
    setF({ ...f, our: n, goals });
  };
  const setGoal = (i, patch) => setF({ ...f, goals: f.goals.map((g, j) => (j === i ? { ...g, ...patch } : g)) });

  async function save(status) {
    setBusy(true); setErr('');
    try {
      await coach.saveResult(matchId, status === 'SCHEDULED' ? { status } : {
        status, ourScore: f.our, theirScore: f.their, isHome: f.isHome, summary: f.summary || undefined, motmStudentId: f.motm || null,
        goals: f.goals
          .filter((g) => (g.studentId && g.studentId !== '__other') || g.name.trim())
          .map((g) => {
            const picked = g.studentId && g.studentId !== '__other';
            return { studentId: picked ? g.studentId : undefined, name: picked ? undefined : g.name.trim(), minute: g.minute ? Number(g.minute) : undefined, penalty: g.penalty };
          }),
      });
      onSaved();
    } catch (x) { setErr(x.message); setBusy(false); }
  }

  const us = <Stepper label="Lansa FA" value={f.our} onChange={setOur} />;
  const them = <Stepper label={m.data.opponent} value={f.their} onChange={(n) => setF({ ...f, their: n })} />;

  return (
    <div className="admin-panel result-form">
      <div className="segmented">
        <button type="button" className={f.status === 'LIVE' ? 'is-on' : ''} onClick={() => setF({ ...f, status: 'LIVE' })}><span className="live-dot" /> Live now</button>
        <button type="button" className={f.status === 'FINISHED' ? 'is-on' : ''} onClick={() => setF({ ...f, status: 'FINISHED' })}>Full time</button>
      </div>
      <div className="score-steppers">{f.isHome ? <>{us}{them}</> : <>{them}{us}</>}</div>

      {f.goals.length > 0 && (
        <>
          <span className="field-label">Lansa scorers <span className="muted small">(optional · shown publicly as first name + initial)</span></span>
          <ul className="goal-rows">
            {f.goals.map((g, i) => (
              <li key={i}>
                <span className="goal-n">{i + 1}</span>
                {squad.length > 0 && g.studentId !== '__other' ? (
                  <select value={g.studentId} onChange={(e) => setGoal(i, { studentId: e.target.value })} aria-label={`Scorer of goal ${i + 1}`}>
                    <option value="">Scorer…</option>
                    {squad.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    <option value="__other">Someone else (type name)</option>
                  </select>
                ) : (
                  <input value={g.name} onChange={(e) => setGoal(i, { name: e.target.value })} placeholder="Scorer name" aria-label={`Scorer of goal ${i + 1}`} />
                )}
                <input className="goal-min" inputMode="numeric" value={g.minute} onChange={(e) => setGoal(i, { minute: e.target.value.replace(/\D/g, '').slice(0, 3) })} placeholder="Min" aria-label="Minute" />
                <button type="button" className={`goal-pen ${g.penalty ? 'is-on' : ''}`} onClick={() => setGoal(i, { penalty: !g.penalty })} aria-pressed={g.penalty} title="Penalty">P</button>
              </li>
            ))}
          </ul>
        </>
      )}

      {squad.length > 0 && (
        <label className="field">
          <span className="field-label">Player of the match (optional)</span>
          <select value={f.motm} onChange={(e) => setF({ ...f, motm: e.target.value })}>
            <option value="">—</option>
            {squad.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
      )}
      <label className="field">
        <span className="field-label">Match report (optional, public)</span>
        <textarea rows={3} value={f.summary} onChange={(e) => setF({ ...f, summary: e.target.value })} maxLength={1200} placeholder="Two or three lines about the game" />
      </label>
      {err && <div className="form-error">{err}</div>}
      <div className="admin-panel-actions wrap-actions">
        {m.data.status !== 'SCHEDULED' && (
          <button type="button" className="btn btn-line" disabled={busy} onClick={() => { if (window.confirm('Clear the score and mark this match as not played?')) save('SCHEDULED'); }}>Clear result</button>
        )}
        <button type="button" className="btn btn-line" onClick={onCancel}>Cancel</button>
        <button type="button" className="btn btn-gold" disabled={busy} onClick={() => save(f.status)}>
          {busy ? <Loader2 className="spin" size={16} /> : <Check size={16} />} {f.status === 'LIVE' ? 'Update live score' : 'Save result'}
        </button>
      </div>
    </div>
  );
}

const SIX_HOURS = 6 * 60 * 60 * 1000;
const isResult = (m) => m.status === 'FINISHED' || (m.status !== 'LIVE' && new Date(m.matchDate) < new Date(Date.now() - SIX_HOURS));

function ScoreLine({ m }) {
  if (m.status === 'SCHEDULED' || m.ourScore == null) return null;
  const outcome = m.ourScore > m.theirScore ? 'W' : m.ourScore < m.theirScore ? 'L' : 'D';
  const home = m.isHome !== false;
  return (
    <div className={`score-line ${m.status === 'LIVE' ? 'is-live' : ''}`}>
      {m.status === 'LIVE' ? <span className="pill pill-live"><span className="live-dot" /> Live</span> : <span className={`wdl wdl-${outcome}`}>{outcome}</span>}
      <b>{home ? 'Lansa FA' : m.opponent}</b>
      <span className="score-num">{home ? m.ourScore : m.theirScore} – {home ? m.theirScore : m.ourScore}</span>
      <b>{home ? m.opponent : 'Lansa FA'}</b>
    </div>
  );
}

function MatchesTab({ me, matches, reloadMatches }) {
  const [editing, setEditing] = useState(null); // 'new' | match id
  const [scoring, setScoring] = useState(null);
  const [view, setView] = useState('upcoming');
  const lead = me.role === 'SUPERADMIN' || me.role === 'HEADCOACH';
  const all = matches.data || [];
  const list = view === 'upcoming' ? all.filter((m) => !isResult(m)) : all.filter(isResult).reverse();
  const saved = () => { setEditing(null); setScoring(null); reloadMatches(); };

  async function remove(m) {
    if (!window.confirm(`Delete the match vs ${m.opponent}?`)) return;
    try { await coach.removeMatch(m.id); reloadMatches(); } catch (e) { window.alert(e.message); }
  }

  return (
    <div className="coach-pane">
      {editing === 'new'
        ? <MatchForm categories={CATS} onSaved={saved} onCancel={() => setEditing(null)} />
        : <button className="btn btn-gold btn-block admin-add" onClick={() => setEditing('new')}><Plus size={18} /> Add a match</button>}
      <div className="segmented">
        <button className={view === 'upcoming' ? 'is-on' : ''} onClick={() => setView('upcoming')}>Upcoming & live</button>
        <button className={view === 'past' ? 'is-on' : ''} onClick={() => setView('past')}>Results</button>
      </div>
      {matches.loading && !matches.data && <Loading />}
      {matches.data && list.length === 0 && <Empty>{view === 'upcoming' ? 'No upcoming matches. Add one above — it appears on the website’s Matches page.' : 'No results yet.'}</Empty>}
      <ul className="admin-list">
        {list.map((m) => {
          const started = new Date(m.matchDate) <= new Date(Date.now() + 30 * 60 * 1000);
          return (
            <li key={m.id} className="admin-card">
              {editing === m.id ? (
                <MatchForm initial={m} categories={CATS} onSaved={saved} onCancel={() => setEditing(null)} />
              ) : scoring === m.id ? (
                <>
                  <b className="admin-card-title">{m.isHome !== false ? `Lansa FA vs ${m.opponent}` : `${m.opponent} vs Lansa FA`}</b>
                  <ResultForm matchId={m.id} onSaved={saved} onCancel={() => setScoring(null)} />
                </>
              ) : (
                <>
                  <div className="admin-card-head">
                    <div>
                      <b className="admin-card-title">vs {m.opponent} {m.category && <Pill tone="gold">{SHORT[m.category]}</Pill>} <Pill>{m.isHome !== false ? 'Home' : 'Away'}</Pill></b>
                      <span className="muted">{m.title}</span>
                    </div>
                  </div>
                  <ScoreLine m={m} />
                  <dl className="admin-facts">
                    <div><dt><Clock size={14} /> When</dt><dd>{dateTime(m.matchDate)}</dd></div>
                    <div><dt><MapPin size={14} /> Where</dt><dd>{m.venue}</dd></div>
                    {m.goals?.length > 0 && <div><dt>Scorers</dt><dd>{m.goals.map((g) => `${g.name}${g.minute ? ` ${g.minute}′` : ''}${g.penalty ? ' (pen)' : ''}`).join(', ')}</dd></div>}
                    {m.motm && <div><dt>Player of the match</dt><dd>{m.motm}</dd></div>}
                    {m.details && !isResult(m) && <div><dt>Details</dt><dd>{m.details}</dd></div>}
                  </dl>
                  <div className="admin-actions">
                    {started && (
                      <button className="btn btn-gold" onClick={() => setScoring(m.id)}>
                        <Trophy size={16} /> {m.status === 'SCHEDULED' ? 'Enter score' : m.status === 'LIVE' ? 'Update score' : 'Edit result'}
                      </button>
                    )}
                    {(lead || m.createdById === me.id) && (
                      <>
                        <button className="btn btn-line" onClick={() => setEditing(m.id)}><Pencil size={16} /> Edit</button>
                        <button className="btn btn-line" onClick={() => remove(m)}><Trash2 size={16} /> Delete</button>
                      </>
                    )}
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ================================================================ Gallery */
/** Shrink big phone photos before upload: max 1800px, JPEG ~85%. */
function shrink(file) {
  return new Promise((resolve) => {
    if (!file.type.startsWith('image/') || file.type === 'image/gif') { resolve(file); return; }
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1800 / Math.max(img.width, img.height));
      if (scale === 1 && file.size < 2.5e6) { resolve(file); return; }
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      c.toBlob((b) => resolve(b || file), 'image/jpeg', 0.85);
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => resolve(file);
    img.src = URL.createObjectURL(file);
  });
}

function AlbumForm({ initial, onSaved, onCancel }) {
  const [title, setTitle] = useState(initial?.title || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const body = { title, description: description || undefined };
      const saved = await (initial ? coach.updateAlbum(initial.id, body) : coach.createAlbum(body));
      onSaved(saved);
    } catch (x) { setErr(x.message); setBusy(false); }
  }
  return (
    <form className="admin-panel" onSubmit={submit}>
      <label className="field"><span className="field-label">Album name</span><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. U-15 Cup 2026" required minLength={2} maxLength={60} /></label>
      <label className="field"><span className="field-label">Short description (optional)</span><input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} /></label>
      {err && <div className="form-error">{err}</div>}
      <div className="admin-panel-actions">
        <button type="button" className="btn btn-line" onClick={onCancel}>Cancel</button>
        <button className="btn btn-gold" disabled={busy}>{busy ? <Loader2 className="spin" size={16} /> : <Check size={16} />} {initial ? 'Save' : 'Create album'}</button>
      </div>
    </form>
  );
}

function AlbumDetail({ album, me, cfg, blocked, onBack, onChanged }) {
  const [files, setFiles] = useState([]);
  const [caption, setCaption] = useState('');
  const [progress, setProgress] = useState(null); // { done, total }
  const [err, setErr] = useState('');
  const [editing, setEditing] = useState(false);
  const lead = me.role === 'SUPERADMIN' || me.role === 'HEADCOACH';
  const canEditAlbum = lead || album.createdById === me.id;
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  async function upload(e) {
    e.preventDefault();
    if (!files.length) return;
    setErr('');
    setProgress({ done: 0, total: files.length });
    const failed = [];
    for (const [i, file] of files.entries()) {
      try {
        const c = await coach.uploadConfig(); // fresh signature for each photo
        const body = new FormData();
        body.append('file', await shrink(file));
        body.append('api_key', c.apiKey);
        body.append('timestamp', c.timestamp);
        body.append('folder', c.folder);
        body.append('signature', c.signature);
        const res = await fetch(`https://api.cloudinary.com/v1_1/${c.cloudName}/image/upload`, { method: 'POST', body });
        const out = await res.json();
        if (!res.ok) throw new Error(out.error?.message || 'Upload failed');
        await coach.addPhoto({ albumId: album.id, title: caption || undefined, imageUrl: out.secure_url, publicId: out.public_id });
      } catch (x) { failed.push(`${file.name}: ${x.message}`); }
      setProgress({ done: i + 1, total: files.length });
    }
    setProgress(null);
    setFiles([]); setCaption('');
    if (failed.length) setErr(`${failed.length} photo(s) didn’t upload — ${failed.join('; ')}`);
    onChanged();
  }
  async function removePhoto(p) {
    if (!window.confirm('Remove this photo from the website?')) return;
    try { await coach.removePhoto(p.id); onChanged(); } catch (x) { window.alert(x.message); }
  }
  async function removeAlbum() {
    const msg = album.items.length ? `Delete “${album.title}” and all ${album.items.length} photos in it?` : `Delete the empty album “${album.title}”?`;
    if (!window.confirm(msg)) return;
    try { await coach.deleteAlbum(album.id); onBack(); onChanged(); } catch (x) { window.alert(x.message); }
  }

  return (
    <div className="coach-pane">
      <button className="text-btn" onClick={onBack}><ChevronLeft size={16} /> All albums</button>
      {editing ? (
        <AlbumForm initial={album} onSaved={() => { setEditing(false); onChanged(); }} onCancel={() => setEditing(false)} />
      ) : (
        <div className="admin-card-head">
          <div>
            <b className="admin-card-title">{album.title}</b>
            <span className="muted">{album.items.length} photo{album.items.length === 1 ? '' : 's'}{album.description ? ` · ${album.description}` : ''}</span>
          </div>
          {canEditAlbum && (
            <div className="admin-actions">
              <button className="icon-round" onClick={() => setEditing(true)} aria-label="Rename album"><Pencil size={16} /></button>
              <button className="icon-round" onClick={removeAlbum} aria-label="Delete album"><Trash2 size={16} /></button>
            </div>
          )}
        </div>
      )}

      {cfg && !cfg.enabled && <Empty>Photo uploads aren’t switched on yet. The admin needs to add the Cloudinary keys to the server settings.</Empty>}
      {cfg?.enabled && (
        <form className="admin-panel" onSubmit={upload}>
          <label className={`upload-drop ${files.length ? 'has-files' : ''}`}>
            {files.length ? (
              <span className="upload-previews">
                {previews.slice(0, 8).map((u) => <img key={u} src={u} alt="" />)}
                {files.length > 8 && <em>+{files.length - 8}</em>}
              </span>
            ) : (
              <><Upload size={26} /><b>Choose photos</b><span>Pick several at once from your camera roll</span></>
            )}
            <input type="file" accept="image/*" multiple onChange={(e) => setFiles([...(e.target.files || [])].slice(0, 30))} disabled={!!progress} />
          </label>
          {files.length > 0 && (
            <label className="field"><span className="field-label">Caption for these photos (optional)</span><input value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={80} placeholder="e.g. Second half action" /></label>
          )}
          {blocked.length > 0 && files.length > 0 && (
            <div className="admin-note is-amber">
              <CameraOff size={16} />
              <span>No photos allowed for: <b>{blocked.map((p) => p.name).join(', ')}</b>. Make sure they aren’t recognisable.</span>
            </div>
          )}
          {progress && (
            <div className="upload-progress" role="status">
              <span style={{ width: `${(progress.done / progress.total) * 100}%` }} />
              <b>Uploading {Math.min(progress.done + 1, progress.total)} of {progress.total}…</b>
            </div>
          )}
          {err && <div className="form-error">{err}</div>}
          {files.length > 0 && !progress && (
            <div className="admin-panel-actions">
              <button type="button" className="btn btn-line" onClick={() => setFiles([])}>Clear</button>
              <button className="btn btn-gold"><Upload size={16} /> Upload {files.length} photo{files.length === 1 ? '' : 's'}</button>
            </div>
          )}
        </form>
      )}

      {album.items.length === 0 && <Empty>No photos in this album yet.</Empty>}
      <ul className="photo-grid">
        {album.items.map((p) => (
          <li key={p.id}>
            <img src={thumb(p.imageUrl, 400)} alt={p.title} loading="lazy" />
            {p.title && <span>{p.title}</span>}
            {(lead || p.createdById === me.id) && <button className="icon-round" onClick={() => removePhoto(p)} aria-label="Remove photo"><Trash2 size={16} /></button>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function GalleryTab({ me }) {
  const [albums, reload] = useLoad(() => coach.albums(), []);
  const [cfg] = useLoad(() => coach.uploadConfig(), []);
  const [players] = useLoad(() => coach.players(), []);
  const [openId, setOpenId] = useState(null);
  const [creating, setCreating] = useState(false);
  const blocked = (players.data || []).filter((p) => !p.photoConsent && p.status === 'active');
  const open = albums.data?.find((a) => a.id === openId);

  if (open) return <AlbumDetail album={open} me={me} cfg={cfg.data} blocked={blocked} onBack={() => setOpenId(null)} onChanged={reload} />;

  return (
    <div className="coach-pane">
      {creating
        ? <AlbumForm onSaved={(a) => { setCreating(false); reload().then(() => setOpenId(a.id)); }} onCancel={() => setCreating(false)} />
        : <button className="btn btn-gold btn-block admin-add" onClick={() => setCreating(true)}><Plus size={18} /> New album</button>}
      <p className="muted small">Albums group photos on the website’s Gallery page — e.g. “Training sessions” or “U-15 Cup 2026”. Open an album to add photos.</p>
      {albums.loading && !albums.data && <Loading />}
      {albums.error && <div className="form-error">{albums.error}</div>}
      {albums.data && albums.data.length === 0 && <Empty>No albums yet. Create one to start adding photos.</Empty>}
      <ul className="album-admin">
        {(albums.data || []).map((a) => (
          <li key={a.id}>
            <button onClick={() => setOpenId(a.id)}>
              {a.items[0] ? <img src={thumb(a.items[0].imageUrl, 300)} alt="" loading="lazy" /> : <span className="album-empty"><Images size={24} /></span>}
              <span><b>{a.title}</b><small>{a.items.length} photo{a.items.length === 1 ? '' : 's'}</small></span>
              <ChevronRight size={18} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ================================================================ Coaches & squads */
function CoachesTab() {
  const [list, , setList] = useLoad(() => coach.coaches(), []);
  const [err, setErr] = useState('');
  async function toggle(c, cat) {
    const next = c.categories.includes(cat) ? c.categories.filter((x) => x !== cat) : [...c.categories, cat];
    setErr('');
    setList(list.data.map((x) => (x.id === c.id ? { ...x, categories: next } : x)));
    try { await coach.setCategories(c.id, next); } catch (e) {
      setErr(e.message);
      setList(list.data); // undo
    }
  }
  return (
    <div className="coach-pane">
      <p className="muted small">Tap a squad to assign it to a coach. Coaches only see the players in their squads. Head coaches see every squad. To add a coach, use Admin → Staff.</p>
      {err && <div className="form-error">{err}</div>}
      {list.loading && !list.data && <Loading />}
      {list.data && list.data.length === 0 && <Empty>No coaches yet. The admin can add them under Admin → Staff.</Empty>}
      <ul className="admin-list">
        {(list.data || []).map((c) => (
          <li key={c.id} className={`admin-card ${c.active ? '' : 'is-off'}`}>
            <div className="admin-card-head">
              <div>
                <b className="admin-card-title">{c.name}</b>
                <span className="muted">{c.email}{c.phone ? ` · ${c.phone}` : ''}</span>
              </div>
              {c.active ? <Pill tone="ok">{ROLE_LABEL[c.role]}</Pill> : <Pill>Deactivated</Pill>}
            </div>
            {c.role === 'HEADCOACH' ? (
              <span className="muted small">All squads</span>
            ) : (
              <div className="chip-row">
                {CATS.map((cat) => (
                  <button key={cat} className={c.categories.includes(cat) ? 'is-on' : ''} onClick={() => toggle(c, cat)} aria-pressed={c.categories.includes(cat)}>
                    {c.categories.includes(cat) && <Check size={14} />} {SQUAD_BY_CATEGORY[cat]}
                  </button>
                ))}
              </div>
            )}
            {c.role === 'COACH' && c.active && c.categories.length === 0 && <span className="admin-note is-amber"><Users size={16} /> No squads yet — this coach can’t see any players.</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ================================================================ Page */
export default function CoachTools() {
  const me = getUser();
  const [scope] = useLoad(() => coach.scope(), []);
  const [matches, reloadMatches] = useLoad(fetchMatches, []);
  const [tab, setTab] = useState('attendance');
  const [squad, setSquad] = useState(null);

  const cats = scope.data?.categories || [];
  useEffect(() => { if (cats.length && !cats.includes(squad)) setSquad(cats[0]); }, [scope.data]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!me) return <Navigate to="/login" replace />;
  if (!['SUPERADMIN', 'HEADCOACH', 'COACH'].includes(me.role)) return <Navigate to="/dashboard" replace />;

  const lead = scope.data?.canManageCoaches;
  const TABS = [
    ['attendance', ClipboardCheck, 'Attendance'],
    ['players', Users, 'Players'],
    ['matches', CalendarDays, 'Matches'],
    ['gallery', Images, 'Gallery'],
    ...(lead ? [['coaches', UserCog, 'Coaches']] : []),
  ];
  const needsSquad = tab === 'attendance' || tab === 'players';

  return (
    <section className="admin coach">
      <div className="wrap">
        <header className="admin-head">
          <div>
            <Kicker>{ROLE_LABEL[me.role]}</Kicker>
            <h1 className="display">Coach tools</h1>
            {scope.data && !lead && (
              <span className="muted">{cats.length ? `Your squads: ${cats.map((c) => SHORT[c]).join(', ')}` : 'No squads assigned yet'}</span>
            )}
          </div>
          {me.role === 'SUPERADMIN' && <Link className="btn btn-line" to="/admin"><LayoutDashboard size={16} /> Admin</Link>}
          {me.role !== 'SUPERADMIN' && <button className="btn btn-line" aria-pressed={tab === 'profile'} onClick={() => setTab('profile')}><IdCard size={16} /> My website profile</button>}
        </header>

        <nav className="admin-tabs" role="tablist">
          {TABS.map(([key, Icon, label]) => (
            <button key={key} role="tab" aria-selected={tab === key} className={tab === key ? 'is-on' : ''} onClick={() => setTab(key)}>
              <Icon size={18} /> <span>{label}</span>
            </button>
          ))}
        </nav>

        {scope.loading && !scope.data && <Loading />}
        {scope.error && <div className="form-error" role="alert">{scope.error}</div>}

        {scope.data && needsSquad && (cats.length === 0 ? <NoSquads /> : (
          <>
            <SquadPicker categories={cats} value={squad} onChange={setSquad} />
            {squad && tab === 'attendance' && <AttendanceTab key={squad} category={squad} />}
            {squad && tab === 'players' && <PlayersTab key={squad} category={squad} me={me} matches={matches.data} />}
          </>
        ))}
        {scope.data && tab === 'matches' && <MatchesTab me={me} matches={matches} reloadMatches={reloadMatches} />}
        {scope.data && tab === 'gallery' && <GalleryTab me={me} scope={scope.data} />}
        {tab === 'profile' && <MyCoachProfile />}
        {scope.data && tab === 'coaches' && lead && <CoachesTab />}
      </div>
    </section>
  );
}
