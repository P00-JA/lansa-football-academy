import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import { Pause, Play } from 'lucide-react';

// Pitch is 100 × 64. Gold = Lansa, white = opponents / defenders.
// Each frame names who has the ball and moves any players that change position.
const DRILLS = [
  {
    key: 'rondo',
    name: 'Rondo',
    squad: 'All squads',
    text: 'Five keep the ball from two. One or two touches, open body shape, always give the passer an angle.',
    players: {
      a: ['g', 36, 20], b: ['g', 50, 14], c: ['g', 64, 20], d: ['g', 62, 44], e: ['g', 38, 44],
      x: ['w', 47, 30], y: ['w', 53, 34],
    },
    frames: [
      { ball: 'a', note: 'Receive on the back foot' },
      { ball: 'b', move: { x: [44, 22], y: [52, 30] }, note: 'Pass away from the press' },
      { ball: 'd', move: { x: [52, 26], y: [56, 38] }, note: 'Split the two defenders' },
      { ball: 'e', move: { x: [48, 38], y: [54, 34] }, note: 'Move to make a new angle' },
      { ball: 'c', move: { x: [52, 26], y: [56, 30], a: [34, 24] }, note: 'Switch it quickly' },
      { ball: 'a', move: { x: [44, 26], y: [52, 32], a: [36, 20] }, note: 'Keep it moving' },
    ],
  },
  {
    key: 'build',
    name: 'Build-up',
    squad: '10–15 · 16–18',
    text: 'Playing out from the back: goalkeeper to centre-back, through midfield, then wide to attack.',
    players: {
      gk: ['g', 6, 32], cb1: ['g', 18, 20], cb2: ['g', 18, 44], cm: ['g', 32, 32],
      lw: ['g', 50, 10], rw: ['g', 50, 54], st: ['g', 60, 32],
      p1: ['w', 40, 22], p2: ['w', 40, 42], p3: ['w', 52, 32],
    },
    frames: [
      { ball: 'gk', note: 'Keeper starts it' },
      { ball: 'cb2', move: { cb2: [20, 48], p2: [28, 44], p1: [34, 28] }, note: 'Centre-back drops wide' },
      { ball: 'cm', move: { cm: [34, 36], p3: [44, 34], cb2: [24, 48] }, note: 'Midfielder shows inside' },
      { ball: 'rw', move: { rw: [58, 54], cm: [44, 40], p2: [40, 48], p3: [50, 44] }, note: 'Out to the wing' },
      { ball: 'st', move: { rw: [70, 54], st: [80, 32], lw: [74, 14], cm: [58, 38], p1: [60, 30], p2: [64, 46], p3: [70, 38] }, note: 'Cross into the box' },
      { ball: 'goal', move: { st: [88, 32] }, note: 'Finish!' },
    ],
  },
  {
    key: 'press',
    name: 'High press',
    squad: '16–18 · Senior',
    text: 'Win it back high: press the ball, cut the passing lanes, force them wide and pounce.',
    players: {
      o1: ['w', 94, 32], o2: ['w', 82, 18], o3: ['w', 82, 46], o4: ['w', 70, 32],
      s: ['g', 64, 32], l: ['g', 60, 14], r: ['g', 60, 50], m: ['g', 52, 32],
    },
    frames: [
      { ball: 'o1', note: 'Their keeper has it' },
      { ball: 'o3', move: { s: [80, 36], r: [70, 52], m: [64, 34] }, note: 'Curve the run — block the middle' },
      { ball: 'o3', move: { r: [78, 50], s: [84, 42], l: [72, 22], m: [70, 32] }, note: 'Trap them on the touchline' },
      { ball: 'r', move: { r: [81, 48], o3: [84, 50] }, note: 'Win it!' },
      { ball: 'goal', move: { r: [92, 36], s: [90, 30], l: [86, 24] }, note: 'Attack the goal fast' },
    ],
  },
];

const GOAL = { goal: [99, 32] };

function positions(drill, frame) {
  const pos = Object.fromEntries(Object.entries(drill.players).map(([id, [, x, y]]) => [id, [x, y]]));
  for (let i = 0; i <= frame; i++) Object.assign(pos, drill.frames[i].move || {});
  return { ...pos, ...GOAL };
}

export default function TacticsBoard() {
  const [di, setDi] = useState(0);
  const [frame, setFrame] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const inView = useInView(ref, { margin: '-80px' });
  const drill = DRILLS[di];
  const pos = useMemo(() => positions(drill, frame), [drill, frame]);
  const prevBall = frame > 0 ? drill.frames[frame - 1].ball : null;
  const ballAt = pos[drill.frames[frame].ball];
  const passFrom = prevBall && prevBall !== drill.frames[frame].ball ? pos[prevBall] : null;
  const last = frame === drill.frames.length - 1;

  useEffect(() => {
    if (paused || !inView || reduce) return undefined;
    const t = setTimeout(() => setFrame((f) => (f + 1) % drill.frames.length), last ? 2600 : 1500);
    return () => clearTimeout(t);
  }, [frame, paused, inView, reduce, drill, last]);

  const pick = (i) => { setDi(i); setFrame(0); };
  const spring = { type: 'spring', stiffness: 60, damping: 14 };

  return (
    <div className="drill" ref={ref}>
      <div className="drill-tabs" role="tablist" aria-label="Training drills">
        {DRILLS.map((d, i) => (
          <button key={d.key} role="tab" aria-selected={i === di} className={i === di ? 'is-on' : ''} onClick={() => pick(i)}>
            {d.name}
          </button>
        ))}
      </div>

      <div className="drill-pitch">
        <svg viewBox="0 0 100 64" role="img" aria-label={`${drill.name} drill: ${drill.text}`}>
          <defs>
            <pattern id="mow" width="20" height="64" patternUnits="userSpaceOnUse">
              <rect width="10" height="64" fill="#1d5b34" />
              <rect x="10" width="10" height="64" fill="#195230" />
            </pattern>
          </defs>
          <rect width="100" height="64" fill="url(#mow)" />
          <g className="chalk">
            <rect x="2" y="2" width="96" height="60" />
            <line x1="50" y1="2" x2="50" y2="62" />
            <circle cx="50" cy="32" r="8" />
            <rect x="2" y="16" width="14" height="32" />
            <rect x="2" y="25" width="5" height="14" />
            <rect x="84" y="16" width="14" height="32" />
            <rect x="93" y="25" width="5" height="14" />
            <path d="M16 26 A7 7 0 0 1 16 38" />
            <path d="M84 26 A7 7 0 0 0 84 38" />
            <rect x="98" y="28.5" width="1.6" height="7" className="goal" />
            <rect x="0.4" y="28.5" width="1.6" height="7" className="goal" />
          </g>

          {passFrom && (
            <motion.line
              key={`${di}-${frame}`}
              x1={passFrom[0]} y1={passFrom[1]} x2={ballAt[0]} y2={ballAt[1]}
              className="pass"
              initial={{ pathLength: 0, opacity: 0.9 }}
              animate={{ pathLength: 1, opacity: 0.9 }}
              transition={{ duration: 0.5 }}
            />
          )}

          {Object.entries(drill.players).map(([id, [team]]) => (
            <motion.g
              key={`${drill.key}-${id}`}
              initial={false}
              animate={{ x: pos[id][0], y: pos[id][1] }}
              transition={reduce ? { duration: 0 } : spring}
            >
              <circle r="2.5" className={team === 'g' ? 'p-gold' : 'p-white'} />
              {drill.frames[frame].ball === id && <circle r="4" className="p-ring" />}
            </motion.g>
          ))}

          <motion.g
            initial={false}
            animate={{ x: ballAt[0] + 1.6, y: ballAt[1] + 1.4 }}
            transition={reduce ? { duration: 0 } : { type: 'tween', duration: 0.5, ease: 'easeOut' }}
          >
            <circle r="1.25" className="p-ball" />
          </motion.g>
        </svg>
        {last && drill.frames[frame].ball === 'goal' && <span className="drill-goal" key={`g-${di}`}>Goal!</span>}
      </div>

      <div className="drill-foot">
        <div>
          <span className="drill-squad">{drill.squad}</span>
          <p className="drill-text">{drill.text}</p>
        </div>
        <div className="drill-step">
          <button className="icon-round" onClick={() => setPaused(!paused)} aria-label={paused ? 'Play drill' : 'Pause drill'}>
            {paused ? <Play size={18} /> : <Pause size={18} />}
          </button>
          <div className="drill-dots">
            {drill.frames.map((f, i) => (
              <button key={i} className={i === frame ? 'is-on' : ''} onClick={() => { setFrame(i); setPaused(true); }} aria-label={`Step ${i + 1}: ${f.note}`} />
            ))}
          </div>
          <b className="drill-note" key={`${di}-${frame}`}>{drill.frames[frame].note}</b>
        </div>
      </div>
    </div>
  );
}
