import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import crest from '../assets/crest.png';
import { AGE_GROUPS, PILLARS } from '../data';
import { PageHeader, Reveal, Kicker } from '../components/ui';

export default function About() {
  return (
    <>
      <PageHeader
        n="01"
        kicker="About"
        title={<>Founded on <span className="gold">discipline.</span></>}
        intro="Lansa Football Academy was established in 2024 with a focus on disciplined football development, match exposure and individual player growth."
      />

      <section className="section paper">
        <div className="wrap story">
          <Reveal className="story-crest">
            <img src={crest} alt="Lansa Football Academy crest" />
            <span className="stamp">Est. 2024</span>
          </Reveal>
          <Reveal className="story-copy" delay={0.1}>
            <Kicker>Our approach</Kicker>
            <h2 className="display">Everything a player does, in one place.</h2>
            <p>
              Technical training, fitness, teamwork, match performance and coach feedback are
              brought together in each player's profile — so players, parents and coaches all see
              the same picture of how a player is growing.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <Reveal className="section-head">
            <Kicker n="02">Five pillars</Kicker>
            <h2 className="display">How we build players.</h2>
          </Reveal>
          <ol className="pillars">
            {PILLARS.map(([t, d], i) => (
              <Reveal as="li" key={t} delay={i * 0.05}>
                <span className="pillar-n">{String(i + 1).padStart(2, '0')}</span>
                <h3>{t}</h3>
                <p>{d}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className="section pinstripe dark-band">
        <div className="wrap">
          <Reveal className="section-head">
            <Kicker n="03">Age categories</Kicker>
            <h2 className="display">Where do you fit?</h2>
          </Reveal>
          <div className="age-table">
            {AGE_GROUPS.map((g, i) => (
              <Reveal key={g.range} delay={i * 0.06} className="age-row">
                <b>{g.range}<small> yrs</small></b>
                <span className="age-label">{g.label}</span>
                <p>{g.text}</p>
              </Reveal>
            ))}
          </div>
          <div className="center-row">
            <Link className="btn btn-gold btn-lg" to="/registration">Register a player <ArrowRight size={20} /></Link>
          </div>
        </div>
      </section>
    </>
  );
}
