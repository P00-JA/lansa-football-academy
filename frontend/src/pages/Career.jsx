import React from 'react';
import { ArrowRight, Mail, MessageCircle } from 'lucide-react';
import { PageHeader, Reveal } from '../components/ui';
import { useAcademy } from '../lib/academy';

const ROLES = [
  ['Coach', 'Lead sessions and help players grow on and off the ball.'],
  ['Support staff', 'Keep match days, training and the academy running smoothly.'],
  ['Football development', 'Bring expertise in fitness, analysis or player welfare.'],
];

export default function Career() {
  const ACADEMY = useAcademy();
  return (
    <>
      <PageHeader
        n="06"
        kicker="Career"
        title={<>Join the <span className="gold">dugout.</span></>}
        intro="Interested in joining Lansa Football Academy as a coach, support staff member or football development professional?"
      />
      <section className="section">
        <div className="wrap">
          <ul className="roles">
            {ROLES.map(([t, d], i) => (
              <Reveal as="li" key={t} delay={i * 0.06}>
                <span className="roles-n">{String(i + 1).padStart(2, '0')}</span>
                <h3>{t}</h3>
                <p>{d}</p>
              </Reveal>
            ))}
          </ul>
          <Reveal className="cta-band">
            <div>
              <h2 className="display">Send us your profile.</h2>
              <p>Our team will contact you about available roles.</p>
            </div>
            {ACADEMY.email ? (
              <a className="btn btn-ink btn-lg" href={`mailto:${ACADEMY.email}`}>
                <Mail size={18} /> Apply by email <ArrowRight size={18} />
              </a>
            ) : (
              <a className="btn btn-ink btn-lg" href={`${ACADEMY.whatsapp}?text=${encodeURIComponent('Hi, I would like to apply for a role at Lansa Football Academy.')}`} target="_blank" rel="noreferrer">
                <MessageCircle size={18} /> Apply on WhatsApp <ArrowRight size={18} />
              </a>
            )}
          </Reveal>
        </div>
      </section>
    </>
  );
}
