import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Phone, CreditCard, Users } from 'lucide-react';
import { ACADEMY } from '../data';
import { usePlans, formatDuration } from '../lib/plans';
import { PageHeader, Reveal, Kicker } from '../components/ui';

const STEPS = [
  [CreditCard, 'Sign up', 'Choose a plan and create the player’s account — it takes about two minutes.'],
  [Phone, 'Pay & confirm', 'Pay for your plan, and the academy confirms your place — call us any time with questions.'],
  [Users, 'Join your squad', "You'll get the link to your squad's WhatsApp group. See you on the pitch."],
];

export default function Registration() {
  const { plans, error } = usePlans();
  return (
    <>
      <PageHeader
        n="02"
        kicker="Registration"
        title={<>Your season <span className="gold">starts here.</span></>}
        intro="Pick a plan and sign up in two minutes. Not sure yet? Start with a free trial."
      />

      <section className="section">
        <div className="wrap">
          {error && <div className="form-error" role="alert">{error}</div>}
          <div className="tickets">
            {!plans && !error && [0, 1, 2].map((i) => <div key={i} className="ticket is-skeleton" />)}
            {(plans || []).map((p, i) => (
              <Reveal key={p.id} delay={i * 0.06} className={`ticket ${p.tag ? 'is-featured' : ''}`}>
                <div className="ticket-top">
                  <span className="ticket-label">Admit one · Lansa FA</span>
                  {p.tag && <span className="ticket-tag">{p.tag}</span>}
                  <h3>{p.name}</h3>
                  <b className="ticket-price">
                    {p.price === 0 ? 'Free' : <><small>₹</small>{p.price.toLocaleString('en-IN')}</>}
                  </b>
                  <span className="ticket-note">{formatDuration(p)}{p.note ? ` · ${p.note}` : ''}</span>
                </div>
                <div className="ticket-stub">
                  <Link className={`btn ${p.tag ? 'btn-gold' : 'btn-line'} btn-block`} to={`/signup?plan=${p.id}`}>
                    {p.price === 0 ? 'Start free trial' : 'Choose plan'}
                  </Link>
                  <span className="ticket-serial">No. {String(i + 1).padStart(3, '0')}</span>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section paper">
        <div className="wrap">
          <Reveal className="section-head">
            <Kicker>How it works</Kicker>
            <h2 className="display">Three steps to kick-off.</h2>
          </Reveal>
          <ol className="steps">
            {STEPS.map(([Icon, t, d], i) => (
              <Reveal as="li" key={t} delay={i * 0.08}>
                <span className="step-n">{i + 1}</span>
                <Icon size={26} />
                <h3>{t}</h3>
                <p>{d}</p>
              </Reveal>
            ))}
          </ol>
          <div className="center-row">
            <a className="btn btn-ink btn-lg" href={`tel:${ACADEMY.phone}`}><Phone size={18} /> Call the academy</a>
            <Link className="btn btn-line-ink btn-lg" to="/login">Already registered? Log in <ArrowRight size={18} /></Link>
          </div>
        </div>
      </section>
    </>
  );
}
