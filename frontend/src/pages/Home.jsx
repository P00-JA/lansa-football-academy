import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  motion, useReducedMotion, useInView, useMotionValue, useSpring, useTransform, AnimatePresence,
} from 'framer-motion';
import { ArrowRight, ArrowUpRight, LineChart, Wallet, MessageCircle, Star, Trophy, Users } from 'lucide-react';
import crest from '../assets/crest.png';
import { AGE_GROUPS, formatPrice } from '../data';
import { usePlans } from '../lib/plans';
import { PitchLines, Reveal, Kicker, Marquee } from '../components/ui';
import Football from '../components/Football';
import KeepyUppy from '../components/KeepyUppy';
import TacticsBoard from '../components/TacticsBoard';

/* ---------------------------------------------------------------- Hero */
function Hero() {
  const reduce = useReducedMotion();
  const up = (d) => (reduce ? {} : {
    initial: { opacity: 0, y: 40 }, animate: { opacity: 1, y: 0 },
    transition: { duration: 0.8, delay: d, ease: [0.2, 0.7, 0.2, 1] },
  });
  // Crest follows the pointer slightly on desktop.
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-1, 1], [10, -10]), { stiffness: 120, damping: 14 });
  const ry = useSpring(useTransform(mx, [-1, 1], [-14, 14]), { stiffness: 120, damping: 14 });
  const onMove = (e) => {
    if (reduce || e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set(((e.clientX - r.left) / r.width) * 2 - 1);
    my.set(((e.clientY - r.top) / r.height) * 2 - 1);
  };

  return (
    <section className="hero pinstripe" onPointerMove={onMove}>
      <div className="flood flood-l" aria-hidden="true" />
      <div className="flood flood-r" aria-hidden="true" />
      <div className="hero-grass" aria-hidden="true"><PitchLines className="hero-grass-lines" /></div>
      <div className="hero-inner">
        <div className="hero-copy">
          <motion.div {...up(0)}>
            <Kicker>Est. 2024 · Football development</Kicker>
          </motion.div>
          <h1 className="display hero-title">
            <motion.span {...up(0.1)}>Build your</motion.span>
            <motion.span {...up(0.2)}>game. <em>Own</em></motion.span>
            <motion.span {...up(0.3)} className="gold">the pitch.</motion.span>
          </h1>
          <motion.p className="lead" {...up(0.45)}>
            Lansa Football Academy helps young players develop skill, discipline, confidence
            and match experience in a structured football environment.
          </motion.p>
          <motion.div className="actions" {...up(0.55)}>
            <Link className="btn btn-gold btn-lg btn-kick" to="/enquire">Book a free trial <ArrowRight size={20} /></Link>
            <Link className="btn btn-line btn-lg" to="/registration">See plans</Link>
          </motion.div>
        </div>

        <motion.div className="hero-crest" style={{ rotateX: rx, rotateY: ry }}>
          <motion.div
            className="crest-ring"
            animate={reduce ? undefined : { rotate: 360 }}
            transition={{ duration: 60, repeat: Infinity, ease: 'linear' }}
            aria-hidden="true"
          >
            <svg viewBox="0 0 200 200">
              <defs><path id="ring" d="M100,100 m-88,0 a88,88 0 1,1 176,0 a88,88 0 1,1 -176,0" /></defs>
              <text><textPath href="#ring">TRAIN · BELIEVE · ACHIEVE · TRAIN · BELIEVE · ACHIEVE ·</textPath></text>
            </svg>
          </motion.div>
          <motion.img
            src={crest}
            alt="Lansa Football Academy crest"
            initial={reduce ? false : { scale: 0.85, opacity: 0, rotate: -8 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            transition={{ duration: 0.9, delay: 0.2, ease: [0.2, 0.7, 0.2, 1] }}
          />
          <motion.div
            className="hero-ball"
            initial={reduce ? false : { x: -260, y: 40, rotate: -540, opacity: 0 }}
            animate={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
            transition={{ duration: 1.4, delay: 0.7, ease: [0.15, 0.8, 0.3, 1] }}
            aria-hidden="true"
          >
            <Football size={64} />
          </motion.div>
        </motion.div>
      </div>

      <div className="hero-foot">
        <span className="live-dot" /> <span>Now registering</span>
        <span className="hero-foot-line" />
        <span>Ages 4 – 19+</span>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- Banners */
function Banners() {
  return (
    <div className="banners">
      <div className="banner banner-gold">
        <Marquee items={['Train', 'Believe', 'Achieve', 'Ages 4–19+', 'Est. 2024', 'Lansa FA']} />
      </div>
      <div className="banner banner-ink">
        <Marquee items={['Matchday ready', 'Discipline', 'Confidence', 'First touch', 'Team first', 'Free trial']} />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Scoreboard */
function CountUp({ to, prefix = '' }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const [n, setN] = useState(reduce ? to : 0);
  useEffect(() => {
    if (!inView || reduce) return undefined;
    let raf;
    const t0 = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / 900);
      setN(Math.round(to * (1 - (1 - p) ** 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, to, reduce]);
  return <b ref={ref}>{prefix}{n}</b>;
}

function Scoreboard() {
  const { plans } = usePlans();
  return (
    <section className="scoreboard" aria-label="Academy at a glance">
      <Reveal className="score-cell"><CountUp to={4} /><span>Age squads</span></Reveal>
      <Reveal className="score-cell" delay={0.08}><CountUp to={plans?.length || 5} /><span>Membership plans</span></Reveal>
      <Reveal className="score-cell" delay={0.16}><b>₹0</b><span>To start a trial</span></Reveal>
      <Reveal className="score-cell" delay={0.24}><b className="is-live"><span className="live-dot" />Live</b><span>Player leaderboard</span></Reveal>
    </section>
  );
}

/* ---------------------------------------------------------------- Squad finder */
const squadFor = (age) => (age <= 9 ? 0 : age <= 15 ? 1 : age <= 18 ? 2 : 3);
const REP_AGE = [7, 12, 17, 21];

function Jersey({ name, number, squad }) {
  return (
    <svg className="jersey" viewBox="0 0 220 240" role="img" aria-label={`Lansa shirt, ${name || 'your name'}, number ${number}`}>
      <defs>
        <pattern id="pin" width="14" height="10" patternUnits="userSpaceOnUse">
          <rect width="14" height="10" fill="#111" />
          <rect width="2" height="10" fill="#1d1d1d" />
        </pattern>
        <clipPath id="shirt">
          <path d="M70 12 L24 32 L2 92 L40 106 L48 84 L48 230 L172 230 L172 84 L180 106 L218 92 L196 32 L150 12 Q110 34 70 12 Z" />
        </clipPath>
      </defs>
      <path d="M70 12 L24 32 L2 92 L40 106 L48 84 L48 230 L172 230 L172 84 L180 106 L218 92 L196 32 L150 12 Q110 34 70 12 Z" fill="url(#pin)" />
      <g clipPath="url(#shirt)">
        <path d="M2 92 L40 106 L44 96 L6 82 Z M218 92 L180 106 L176 96 L214 82 Z" fill="#f5c51b" />
        <rect x="48" y="222" width="124" height="8" fill="#f5c51b" />
      </g>
      <path d="M70 12 Q110 34 150 12" fill="none" stroke="#f5c51b" strokeWidth="5" />
      <path d="M70 12 L24 32 L2 92 L40 106 L48 84 L48 230 L172 230 L172 84 L180 106 L218 92 L196 32 L150 12 Q110 34 70 12 Z" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" />
      <text x="110" y="76" className="jersey-name" textLength={name.length > 8 ? 112 : undefined} lengthAdjust="spacingAndGlyphs">
        {(name || 'Your name').toUpperCase()}
      </text>
      <motion.text
        key={number}
        x="110" y="188"
        className="jersey-num"
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 16 }}
        style={{ transformOrigin: '110px 150px' }}
      >
        {number}
      </motion.text>
      <text x="110" y="214" className="jersey-squad">{squad}</text>
    </svg>
  );
}

function SquadFinder() {
  const [age, setAge] = useState(11);
  const [name, setName] = useState('');
  const [number, setNumber] = useState('10');
  const idx = squadFor(age);
  const g = AGE_GROUPS[idx];
  const reduce = useReducedMotion();

  return (
    <section className="section paper finder-section">
      <div className="wrap">
        <Reveal className="section-head">
          <Kicker n="01">The pathway</Kicker>
          <h2 className="display">Find your <span className="gold">squad.</span></h2>
          <p>Four squads, one pathway. Slide to the player’s age to find their squad, then put their name and favourite number on the shirt.</p>
        </Reveal>

        <div className="finder">
          <div className="finder-shirt">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={idx}
                initial={reduce ? false : { rotateY: -90, opacity: 0 }}
                animate={{ rotateY: 0, opacity: 1 }}
                exit={reduce ? undefined : { rotateY: 90, opacity: 0 }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
              >
                <Jersey name={name.trim()} number={Number(number) || 10} squad={g.label} />
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="finder-controls">
            <label className="finder-age">
              <span className="finder-label">Player’s age</span>
              <span className="finder-age-val"><b>{age}</b> years</span>
              <input
                type="range" min="4" max="30" value={age}
                onChange={(e) => setAge(Number(e.target.value))}
                style={{ '--p': `${((age - 4) / 26) * 100}%` }}
                aria-label="Player's age"
              />
            </label>

            <div className="finder-kit">
              <label className="finder-name">
                <span className="finder-label">Name on the shirt</span>
                <input value={name} onChange={(e) => setName(e.target.value.slice(0, 12))} placeholder="Type a name" maxLength={12} autoComplete="off" />
              </label>
              <label className="finder-name finder-number">
                <span className="finder-label">Shirt no.</span>
                <input
                  type="text" inputMode="numeric" pattern="[0-9]*" maxLength={2} value={number} placeholder="10"
                  onChange={(e) => setNumber(e.target.value.replace(/\D/g, '').slice(0, 2))}
                  onBlur={() => { if (!number || Number(number) === 0) setNumber('10'); }}
                  aria-label="Shirt number, 1 to 99"
                />
              </label>
            </div>

            <div className="finder-chips" role="group" aria-label="Squads">
              {AGE_GROUPS.map((s, i) => (
                <button key={s.label} className={i === idx ? 'is-on' : ''} onClick={() => setAge(REP_AGE[i])}>
                  <b>{s.range}</b><span>{s.label}</span>
                </button>
              ))}
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={idx}
                className="finder-result"
                initial={reduce ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
              >
                <span className="finder-label">{g.label} squad · {g.range} years</span>
                <p>{g.text}</p>
              </motion.div>
            </AnimatePresence>

            <Link className="btn btn-ink btn-lg btn-kick" to="/enquire">
              Book {name.trim() ? `${name.trim()}’s` : 'a'} free trial <ArrowRight size={20} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- Training ground */
function TrainingGround() {
  return (
    <section className="section ground">
      <div className="wrap">
        <Reveal className="section-head">
          <Kicker n="02">On the training ground</Kicker>
          <h2 className="display">Every session <span className="gold">has a plan.</span></h2>
          <p>A peek at the coach’s board. Pick a drill and watch it play out.</p>
        </Reveal>
        <Reveal><TacticsBoard /></Reveal>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- Why + player card */
function PlayerCard() {
  const reduce = useReducedMotion();
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const rx = useSpring(useTransform(my, [0, 1], [12, -12]), { stiffness: 150, damping: 15 });
  const ry = useSpring(useTransform(mx, [0, 1], [-14, 14]), { stiffness: 150, damping: 15 });
  const glare = useTransform([mx, my], ([x, y]) => `radial-gradient(circle at ${x * 100}% ${y * 100}%, rgba(255,255,255,0.28), transparent 55%)`);
  const move = (e) => {
    if (reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width);
    my.set((e.clientY - r.top) / r.height);
  };
  const leave = () => { mx.set(0.5); my.set(0.5); };
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });

  return (
    <div className="pcard-wrap" ref={ref}>
      <motion.div className="pcard" style={{ rotateX: rx, rotateY: ry }} onPointerMove={move} onPointerLeave={leave}>
        <motion.span className="pcard-glare" style={{ background: glare }} />
        <div className="pcard-top">
          <div>
            <span className="pcard-rating"><CountUp to={8} /><small>/10</small></span>
            <span className="pcard-pos">CM</span>
          </div>
          <img src={crest} alt="" />
        </div>
        <Football size={92} className="pcard-ball" />
        <b className="pcard-name">Your player</b>
        <span className="pcard-squad">Development · 10–15</span>
        <div className="pcard-stats">
          {[[Star, 'Coach rating', '8/10', 80], [Trophy, 'Leaderboard', '#4', 86], [Users, 'Squad', 'U-15', 64]].map(([Icon, l, v, w], i) => (
            <div key={l}>
              <span><Icon size={14} /> {l}</span><b>{v}</b>
              <i><motion.em initial={{ width: 0 }} animate={inView ? { width: `${w}%` } : {}} transition={{ duration: 1, delay: 0.3 + i * 0.15 }} /></i>
            </div>
          ))}
        </div>
        <p className="pcard-review">“Lovely first touch. Keep scanning before you receive.” <span>— Coach</span></p>
      </motion.div>
      <span className="pcard-caption">Example player profile</span>
    </div>
  );
}

function WhyLansa() {
  const items = [
    [LineChart, 'Player progress', 'Coach ratings, match reviews and a leaderboard — progress you can actually see, in one profile.'],
    [Wallet, 'Transparent fees', 'See your plan, when it ends and what’s been paid. Pay online or at the academy.'],
    [MessageCircle, 'Community', 'Once confirmed, players join their squad’s WhatsApp group with teammates and coaches.'],
  ];
  return (
    <section className="section">
      <div className="wrap why">
        <div className="why-side">
          <Reveal className="section-head">
            <Kicker n="03">Why Lansa</Kicker>
            <h2 className="display">More than training. A player <span className="gold">development</span> journey.</h2>
            <Link className="btn btn-line" to="/about">Our approach <ArrowUpRight size={18} /></Link>
          </Reveal>
          <PlayerCard />
        </div>
        <ol className="why-list">
          {items.map(([Icon, title, text], i) => (
            <Reveal as="li" key={title} delay={i * 0.06}>
              <span className="why-n">0{i + 1}</span>
              <div>
                <h3><Icon size={22} /> {title}</h3>
                <p>{text}</p>
              </div>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- Warm-up game */
function WarmUp() {
  return (
    <section className="section warmup">
      <div className="wrap warmup-grid">
        <Reveal className="section-head">
          <Kicker n="04">Half-time challenge</Kicker>
          <h2 className="display">How many <br />keepy-ups?</h2>
          <p>Tap the ball to keep it in the air. Tap its left side to send it right, and the right side to send it left. Beat your best, then bring that touch to training.</p>
          <Link className="btn btn-ink btn-lg btn-kick" to="/enquire">Show us at a free trial <ArrowRight size={20} /></Link>
        </Reveal>
        <Reveal><KeepyUppy /></Reveal>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- Plans */
function PlansTeaser() {
  const { plans } = usePlans();
  return (
    <section className="section pinstripe dark-band">
      <div className="wrap">
        <Reveal className="section-head center">
          <Kicker n="05">Membership</Kicker>
          <h2 className="display">Pick your season.</h2>
        </Reveal>
        <Reveal className="plan-strip">
          {(plans || []).map((p) => (
            <Link key={p.id} to={`/enquire?plan=${p.id}`} className={`plan-chip ${p.tag ? 'is-tagged' : ''}`}>
              {p.tag && <span className="plan-chip-tag">{p.tag}</span>}
              <span>{p.name}</span>
              <b>{formatPrice(p.price)}</b>
              <ArrowUpRight className="plan-chip-go" size={18} />
            </Link>
          ))}
          {!plans && [0, 1, 2, 3, 4].map((i) => <div key={i} className="plan-chip is-skeleton" />)}
        </Reveal>
        <span className="swipe-hint">Swipe for all plans <ArrowRight size={14} /></span>
        <div className="center-row">
          <Link className="btn btn-gold btn-lg btn-kick" to="/registration">See plans & enquire <ArrowRight size={20} /></Link>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <Hero />
      <Banners />
      <Scoreboard />
      <SquadFinder />
      <TrainingGround />
      <WhyLansa />
      <WarmUp />
      <PlansTeaser />
    </>
  );
}
