import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

// Brand icons were removed from lucide-react 1.x, so these are drawn inline in the same stroke style.
const svgProps = (size) => ({
  width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
  strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
});
export const Instagram = ({ size = 18 }) => (
  <svg {...svgProps(size)}>
    <rect x="2" y="2" width="20" height="20" rx="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
  </svg>
);
export const Youtube = ({ size = 18 }) => (
  <svg {...svgProps(size)}>
    <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
    <path d="m10 15 5-3-5-3z" />
  </svg>
);

/** Half a football pitch in chalk lines, drawn on load. Purely decorative. */
export function PitchLines({ className = '' }) {
  const reduce = useReducedMotion();
  const draw = (delay) => (reduce ? {} : {
    initial: { pathLength: 0, opacity: 0 },
    animate: { pathLength: 1, opacity: 1 },
    transition: { duration: 1.8, delay, ease: 'easeInOut' },
  });
  return (
    <svg className={`pitch-lines ${className}`} viewBox="0 0 1000 640" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <motion.rect x="20" y="20" width="960" height="600" {...draw(0)} />
      <motion.line x1="500" y1="20" x2="500" y2="620" {...draw(0.2)} />
      <motion.circle cx="500" cy="320" r="92" {...draw(0.4)} />
      <motion.rect x="20" y="170" width="150" height="300" {...draw(0.5)} />
      <motion.rect x="20" y="245" width="52" height="150" {...draw(0.6)} />
      <motion.rect x="830" y="170" width="150" height="300" {...draw(0.5)} />
      <motion.rect x="928" y="245" width="52" height="150" {...draw(0.6)} />
      <motion.path d="M170 268 A70 70 0 0 1 170 372" {...draw(0.8)} />
      <motion.path d="M830 268 A70 70 0 0 0 830 372" {...draw(0.8)} />
      <circle cx="500" cy="320" r="4" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Fades content up as it scrolls into view. */
export function Reveal({ children, delay = 0, className, as = 'div' }) {
  const reduce = useReducedMotion();
  const Tag = motion[as];
  if (reduce) return <Tag className={className}>{children}</Tag>;
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.6, delay, ease: [0.2, 0.7, 0.2, 1] }}
    >
      {children}
    </Tag>
  );
}

/** Numbered section label, styled like a matchday programme. */
export function Kicker({ n, children }) {
  return (
    <span className="kicker">
      {n && <span className="kicker-n">{n}</span>}
      {children}
    </span>
  );
}

export function PageHeader({ n, kicker, title, intro }) {
  return (
    <header className="page-head">
      <div className="flood flood-r page-flood" aria-hidden="true" />
      <div className="page-head-inner">
        <Reveal>
          <Kicker n={n}>{kicker}</Kicker>
          <h1 className="display">{title}</h1>
          {intro && <p className="lead">{intro}</p>}
        </Reveal>
      </div>
      <PitchLines className="page-head-pitch" />
    </header>
  );
}

export function Marquee({ items }) {
  const row = [...items, ...items];
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee-track">
        {row.map((t, i) => (
          <span key={i}>{t}<i className="marquee-dot" /></span>
        ))}
      </div>
    </div>
  );
}
