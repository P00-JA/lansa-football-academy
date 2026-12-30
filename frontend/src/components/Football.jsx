import React, { useId } from 'react';

// Classic black-and-white match ball, drawn from geometry so it stays crisp at any size.
const rad = (d) => (d * Math.PI) / 180;
const pt = (r, a, cx = 0, cy = 0) => [cx + r * Math.cos(rad(a)), cy + r * Math.sin(rad(a))];
const pentagon = (cx, cy, r, rot) => Array.from({ length: 5 }, (_, i) => pt(r, rot + i * 72, cx, cy));
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

const CENTRE = pentagon(0, 0, 15, -90);
const PATCHES = CENTRE.map((_, k) => {
  const a = -90 + k * 72;
  const [cx, cy] = pt(41, a);
  return pentagon(cx, cy, 14, a + 180); // first vertex points at the centre
});
const SEAMS = [
  ...CENTRE.map((v, k) => [v, PATCHES[k][0]]),
  ...PATCHES.map((p, k) => {
    const q = PATCHES[(k + 1) % 5];
    const a = [p[1], p[4]].sort((x, y) => dist(x, q[0]) - dist(y, q[0]))[0];
    const b = [q[1], q[4]].sort((x, y) => dist(x, p[0]) - dist(y, p[0]))[0];
    return [a, b];
  }),
];
const poly = (pts) => pts.map((p) => p.map((n) => n.toFixed(2)).join(',')).join(' ');

export default function Football({ size = 96, className = '' }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className={className} width={size} height={size} viewBox="-50 -50 100 100" aria-hidden="true">
      <defs>
        <clipPath id={`c${id}`}><circle r="47" /></clipPath>
        <radialGradient id={`g${id}`} cx="0.32" cy="0.28" r="0.85">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.7" stopColor="#000" stopOpacity="0.05" />
          <stop offset="1" stopColor="#000" stopOpacity="0.45" />
        </radialGradient>
      </defs>
      <circle r="47" fill="#f7f5ef" />
      <g clipPath={`url(#c${id})`}>
        {SEAMS.map(([a, b], i) => (
          <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#2b2b2b" strokeWidth="1.4" />
        ))}
        <polygon points={poly(CENTRE)} fill="#111" />
        {PATCHES.map((p, i) => <polygon key={i} points={poly(p)} fill="#111" />)}
        <circle r="47" fill={`url(#g${id})`} />
      </g>
      <circle r="47" fill="none" stroke="#0a0a0a" strokeWidth="2" />
    </svg>
  );
}
