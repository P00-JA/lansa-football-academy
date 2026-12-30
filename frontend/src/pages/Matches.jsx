import React, { useEffect, useState } from 'react';
import { CalendarDays, MapPin, Clock, Loader2, Star } from 'lucide-react';
import crest from '../assets/crest.png';
import { PageHeader, Reveal } from '../components/ui';
import Football from '../components/Football';
import { fetchMatches } from '../lib/api';
import { SQUAD_BY_CATEGORY } from '../data';
import { useAcademy } from '../lib/academy';

const day = (d) => new Date(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const time = (d) => new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const SIX_HOURS = 6 * 60 * 60 * 1000;
const isResult = (m) => m.status === 'FINISHED';
const isUpcoming = (m) => m.status === 'SCHEDULED' && new Date(m.matchDate) > new Date(Date.now() - SIX_HOURS);
const outcome = (m) => (m.ourScore > m.theirScore ? 'W' : m.ourScore < m.theirScore ? 'L' : 'D');
const OUTCOME = { W: 'Win', D: 'Draw', L: 'Loss' };

function Team({ name, ours }) {
  return (
    <div className="fixture-team">
      {ours ? <img src={crest} alt="" /> : <div className="fixture-tbc">{name.charAt(0).toUpperCase()}</div>}
      <b>{ours ? 'Lansa FA' : name}</b>
    </div>
  );
}

/** "Kiran P. 12′, 54′ (pen) · Riya S. 70′" — grouped by scorer. */
function scorers(goals) {
  const by = new Map();
  for (const g of goals) {
    if (!by.has(g.name)) by.set(g.name, []);
    by.get(g.name).push(`${g.minute ? `${g.minute}′` : ''}${g.penalty ? ' (pen)' : ''}`.trim());
  }
  return [...by.entries()].map(([name, mins]) => ({ name, mins: mins.filter(Boolean).join(', ') }));
}

/** Big scoreboard: used for a live match, the next fixture, or the latest result. */
function Scoreboard({ m, label }) {
  const home = m.isHome !== false;
  const played = m.status !== 'SCHEDULED' && m.ourScore != null;
  const left = home ? m.ourScore : m.theirScore;
  const right = home ? m.theirScore : m.ourScore;
  return (
    <Reveal className={`fixture ${m.status === 'LIVE' ? 'is-live' : ''}`}>
      <div className="fixture-bar">
        <span className="live-dot" /> {label}
        {m.category && <span className="fixture-squad">{SQUAD_BY_CATEGORY[m.category]}</span>}
      </div>
      <div className="fixture-body">
        <Team name={home ? 'Lansa FA' : m.opponent} ours={home} />
        <div className="fixture-score">
          <span>{played ? left : '–'}</span><i>{m.status === 'LIVE' ? 'live' : played ? 'FT' : 'vs'}</i><span>{played ? right : '–'}</span>
        </div>
        <Team name={home ? m.opponent : 'Lansa FA'} ours={!home} />
      </div>
      {played && m.goals.length > 0 && (
        <div className="fixture-goals">
          <Football size={16} />
          {scorers(m.goals).map((s) => <span key={s.name}><b>{s.name}</b> {s.mins}</span>)}
        </div>
      )}
      {played && m.motm && <p className="fixture-motm"><Star size={15} /> Player of the match: <b>{m.motm}</b></p>}
      {(m.summary || (!played && m.details)) && <p className="fixture-details">{played ? m.summary : m.details}</p>}
      <div className="fixture-meta">
        <span><CalendarDays size={16} /> {day(m.matchDate)}</span>
        <span><Clock size={16} /> {time(m.matchDate)}</span>
        <span><MapPin size={16} /> {m.venue}</span>
      </div>
    </Reveal>
  );
}

function ResultCard({ m }) {
  const o = outcome(m);
  const home = m.isHome !== false;
  return (
    <Reveal as="li" className="result-card">
      <div className="result-top">
        <span className={`wdl wdl-${o}`} title={OUTCOME[o]}>{o}</span>
        <span className="muted small">{day(m.matchDate)} · {m.title}{m.category ? ` · ${SQUAD_BY_CATEGORY[m.category].split(' · ')[1]}` : ''}</span>
      </div>
      <div className="result-score">
        <b className={home ? 'is-us' : ''}>{home ? 'Lansa FA' : m.opponent}</b>
        <span>{home ? m.ourScore : m.theirScore}<i>–</i>{home ? m.theirScore : m.ourScore}</span>
        <b className={home ? '' : 'is-us'}>{home ? m.opponent : 'Lansa FA'}</b>
      </div>
      {m.goals.length > 0 && (
        <p className="result-goals"><Football size={14} /> {scorers(m.goals).map((s) => `${s.name}${s.mins ? ` ${s.mins}` : ''}`).join(' · ')}</p>
      )}
      {m.motm && <p className="result-motm"><Star size={14} /> {m.motm}</p>}
      {m.summary && <p className="result-summary">{m.summary}</p>}
    </Reveal>
  );
}

function SeasonRecord({ results }) {
  const t = results.reduce((a, m) => {
    const o = outcome(m);
    a.P++; a[o]++; a.GF += m.ourScore; a.GA += m.theirScore;
    return a;
  }, { P: 0, W: 0, D: 0, L: 0, GF: 0, GA: 0 });
  const form = results.slice(0, 5);
  return (
    <Reveal className="season">
      <div className="season-cells">
        {[['P', 'Played'], ['W', 'Won'], ['D', 'Drawn'], ['L', 'Lost'], ['GF', 'Goals for'], ['GA', 'Against']].map(([k, label]) => (
          <div key={k}><b>{t[k]}</b><span>{label}</span></div>
        ))}
      </div>
      <div className="season-form">
        <span>Form</span>
        {form.map((m) => <i key={m.id} className={`wdl wdl-${outcome(m)}`} title={`${OUTCOME[outcome(m)]} vs ${m.opponent}`}>{outcome(m)}</i>)}
      </div>
    </Reveal>
  );
}

export default function Matches() {
  const ACADEMY = useAcademy();
  const [matches, setMatches] = useState(null);
  const [error, setError] = useState('');
  const load = () => fetchMatches().then(setMatches).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const live = (matches || []).filter((m) => m.status === 'LIVE');
  // Refresh every 30 seconds while a match is live.
  useEffect(() => {
    if (!live.length) return undefined;
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [live.length]);

  const upcoming = (matches || []).filter(isUpcoming);
  const results = (matches || []).filter(isResult).reverse();
  const next = upcoming[0];

  return (
    <>
      <PageHeader
        n="03"
        kicker="Match centre"
        title={<>Fixtures & <span className="gold">results.</span></>}
        intro="Live scores, upcoming fixtures and every result — updated by our coaching staff."
      />
      <section className="section">
        <div className="wrap">
          {!matches && !error && <p className="muted center-text"><Loader2 className="spin" size={18} /> Loading fixtures…</p>}
          {error && <p className="muted center-text">{error}</p>}

          {live.map((m) => <Scoreboard key={m.id} m={m} label="Live now" />)}

          {matches && (next
            ? <Scoreboard m={next} label="Next fixture" />
            : !live.length && (
              <p className="muted center-text">
                No upcoming fixtures right now.{ACADEMY.instagram && <> Follow us on <a className="gold" href={ACADEMY.instagram} target="_blank" rel="noreferrer">Instagram</a> for match-day updates.</>}
              </p>
            ))}

          {upcoming.length > 1 && (
            <>
              <h2 className="kicker center-kicker">More fixtures</h2>
              <ul className="fixture-list">
                {upcoming.slice(1).map((m) => {
                  const d = new Date(m.matchDate);
                  return (
                    <Reveal as="li" key={m.id} className="fixture-row">
                      <span className="fixture-date"><b>{d.getDate()}</b><span>{d.toLocaleDateString('en-IN', { month: 'short' })}</span></span>
                      <span className="fixture-info">
                        <b>{m.isHome !== false ? `Lansa FA vs ${m.opponent}` : `${m.opponent} vs Lansa FA`}</b>
                        <small>
                          <span>{m.title}{m.category ? ` · ${SQUAD_BY_CATEGORY[m.category]}` : ''}</span>
                          <span><Clock size={13} /> {time(m.matchDate)}</span>
                          <span><MapPin size={13} /> {m.venue}</span>
                        </small>
                        {m.details && <p>{m.details}</p>}
                      </span>
                    </Reveal>
                  );
                })}
              </ul>
            </>
          )}

          {results.length > 0 && (
            <>
              <h2 className="kicker center-kicker">Results</h2>
              <SeasonRecord results={results} />
              <ul className="result-list">{results.map((m) => <ResultCard key={m.id} m={m} />)}</ul>
            </>
          )}
        </div>
      </section>
    </>
  );
}
