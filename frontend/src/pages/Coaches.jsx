import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PageHeader, Reveal, Kicker } from '../components/ui';
import { fetchCoaches } from '../lib/api';

// 4-3-3 positions on a 100 x 140 vertical pitch.
const FORMATION = [
  [50, 128], [18, 104], [39, 108], [61, 108], [82, 104],
  [28, 90], [50, 95], [72, 90], [20, 40], [50, 32], [80, 40],
];

function TacticsBoard() {
  return (
    <svg className="tactics" viewBox="0 0 100 140" aria-hidden="true">
      <rect x="2" y="2" width="96" height="136" rx="1" />
      <line x1="2" y1="70" x2="98" y2="70" />
      <circle cx="50" cy="70" r="12" />
      <rect x="26" y="2" width="48" height="20" />
      <rect x="26" y="118" width="48" height="20" />
      {FORMATION.map(([x, y], i) => (
        <g key={i} className="tactics-dot" style={{ '--d': `${i * 0.07}s` }}>
          <circle cx={x} cy={y} r="4.2" />
          <text x={x} y={y + 1.6}>{i + 1}</text>
        </g>
      ))}
      <path className="tactics-arrow" d="M50 95 Q 68 66 80 44" />
      <path className="tactics-arrow" d="M28 90 Q 20 66 20 45" />
    </svg>
  );
}

export default function Coaches() {
  const [coaches, setCoaches] = useState([]);
  // If this fails, the rest of the page still makes sense without it.
  useEffect(() => { fetchCoaches().then(setCoaches, () => {}); }, []);
  const roles = [
    ['Head Coach', 'Academy-wide oversight of player and coach performance, setting the standard for every squad.'],
    ['Coaches', 'Run training sessions, review matches, award marks and write development feedback for each player.'],
  ];
  return (
    <>
      <PageHeader
        n="05"
        kicker="Coaches"
        title={<>The people <span className="gold">behind the plan.</span></>}
      />
      {coaches.length > 0 && (
        <section className="section">
          <div className="wrap">
            <ul className="coach-cards">
              {coaches.map((c, i) => (
                <Reveal as="li" key={c.id} delay={Math.min(i, 5) * 0.06} className="coach-card">
                  {c.photo ? <img src={c.photo} alt={c.name} loading="lazy" /> : <span className="coach-card-blank" aria-hidden="true">{c.name[0]}</span>}
                  <div>
                    <span className="coach-card-title">{c.title}</span>
                    <h2>{c.name}</h2>
                    {c.bio && <p>{c.bio}</p>}
                  </div>
                </Reveal>
              ))}
            </ul>
          </div>
        </section>
      )}
      <section className="section">
        <div className="wrap coaches">
          <Reveal className="tactics-wrap">
            <TacticsBoard />
          </Reveal>
          <div className="coach-roles">
            <Kicker>The coaching structure</Kicker>
            {roles.map(([t, d], i) => (
              <Reveal key={t} delay={i * 0.1} className="coach-role">
                <span className="coach-badge">{i === 0 ? 'HC' : 'C'}</span>
                <div>
                  <h3>{t}</h3>
                  <p>{d}</p>
                </div>
              </Reveal>
            ))}
            <Reveal className="coach-role muted-role" delay={0.2}>
              <span className="coach-badge">+</span>
              <div>
                <h3>Want to coach with us?</h3>
                <p>We're always interested in hearing from coaches and football development professionals.</p>
                <Link className="text-link" to="/career">See careers <ArrowRight size={16} /></Link>
              </div>
            </Reveal>
          </div>
        </div>
      </section>
    </>
  );
}
