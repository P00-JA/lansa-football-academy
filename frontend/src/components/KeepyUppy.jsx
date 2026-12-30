import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Trophy } from 'lucide-react';
import Football from './Football';

const SIZE = 84;          // ball diameter in px
const R = SIZE / 2;
const BEST_KEY = 'lansa_keepy_best';
// Gravity scales with the box so the hang time is the same on a phone and a laptop, and rises a little as the count grows.
const gravity = (H, count) => H * 4.4 * (1 + Math.min(count, 40) * 0.012);

function readBest() {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; }
}
function saveBest(n) {
  try { localStorage.setItem(BEST_KEY, String(n)); } catch { /* private mode */ }
}

/** Tap-the-ball juggling game. Physics runs in requestAnimationFrame and writes transforms directly. */
export default function KeepyUppy() {
  const box = useRef(null);
  const ball = useRef(null);
  const shadow = useRef(null);
  const s = useRef({ x: null, y: null, vx: 0, vy: 0, rot: 0, playing: false, count: 0 });
  const [count, setCount] = useState(0);
  const [best, setBest] = useState(readBest);
  const [phase, setPhase] = useState('idle'); // idle | playing | over
  const [pop, setPop] = useState(0);

  useEffect(() => {
    let raf;
    let last = performance.now();
    const step = (t) => {
      const dt = Math.min(0.033, (t - last) / 1000);
      last = t;
      const st = s.current;
      const el = box.current;
      if (el && ball.current) {
        const W = el.clientWidth;
        const H = el.clientHeight;
        const floor = H - R - 6;
        if (st.x == null) { st.x = W / 2; st.y = floor; }
        if (st.playing) {
          const g = gravity(H, st.count);
          st.vy += g * dt;
          st.x += st.vx * dt;
          st.y += st.vy * dt;
          st.rot += st.vx * dt * 1.6;
          if (st.x < R) { st.x = R; st.vx = Math.abs(st.vx) * 0.75; }
          if (st.x > W - R) { st.x = W - R; st.vx = -Math.abs(st.vx) * 0.75; }
          if (st.y < R) { st.y = R; st.vy = Math.abs(st.vy) * 0.3; }
          if (st.y >= floor) {
            st.y = floor;
            st.playing = false;
            st.vx = 0;
            setPhase('over');
            setBest((b) => {
              if (st.count > b) { saveBest(st.count); return st.count; }
              return b;
            });
          }
        } else {
          st.x = Math.min(Math.max(st.x, R), W - R);
          st.y = floor;
        }
        ball.current.style.transform = `translate(${st.x - R}px, ${st.y - R}px) rotate(${st.rot}deg)`;
        const lift = Math.min(1, (floor - st.y) / (H * 0.8));
        shadow.current.style.transform = `translateX(${st.x - R}px) scale(${1 - lift * 0.6})`;
        shadow.current.style.opacity = String(0.55 - lift * 0.4);
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  function kick(e) {
    const el = box.current;
    const rect = el.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const st = s.current;
    // Generous hit area so it is playable with a thumb.
    if (Math.hypot(px - st.x, py - st.y) > R * 1.7) return;
    const H = el.clientHeight;
    const off = (px - st.x) / R; // tap left of centre → ball goes right
    st.vx = -off * 320 + (Math.random() - 0.5) * 160;
    st.vy = -Math.sqrt(2 * gravity(H, st.count) * H * (0.5 + Math.random() * 0.12));
    if (!st.playing) { st.count = 0; setPhase('playing'); }
    st.playing = true;
    st.count += 1;
    setCount(st.count);
    setPop((p) => p + 1);
  }

  return (
    <div className="keepy">
      <div className="keepy-hud">
        <span className="keepy-count" key={pop}>{count}</span>
        <span className="keepy-best"><Trophy size={16} /> Best {best}</span>
      </div>
      <div
        ref={box}
        className={`keepy-box is-${phase}`}
        onPointerDown={kick}
        role="application"
        aria-label="Keepy-up game: tap the ball to keep it in the air"
      >
        <span ref={shadow} className="keepy-shadow" />
        <div ref={ball} className="keepy-ball"><Football size={SIZE} /></div>
        <p className="keepy-msg" aria-live="polite">
          {phase === 'idle' && <>Tap the ball to start</>}
          {phase === 'over' && <><b>{count} keepy-up{count === 1 ? '' : 's'}!</b> <span><RotateCcw size={14} /> Tap the ball to go again</span></>}
        </p>
      </div>
    </div>
  );
}
