import React from 'react';
import { ArrowRight, Mail, MessageCircle } from 'lucide-react';
import { PageHeader, Reveal } from '../components/ui';
import { useAcademy } from '../lib/academy';

const ROLES = [
  ['Coach', 'Lead sessions and help players grow on and off the ball.'],
  ['Support staff', 'Keep match days, training and the academy running smoothly.'],
  ['Football development', 'Bring expertise in fitness, analysis or player welfare.'],
];

/** A ready-to-fill application, so the academy gets what it needs in the first email. */
function application(role) {
  return {
    subject: `Job application: ${role}`,
    body: [
      'Hello Lansa Football Academy,', '', `I would like to apply for: ${role}`, '',
      'Name: ', 'Phone: ', 'City: ', 'Experience: ', 'Coaching licences / qualifications: ', 'Available from: ', '',
      '(Please attach your CV)',
    ].join('\r\n'),
  };
}
const mailto = (to, role) => {
  const { subject, body } = application(role);
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
};
const gmail = (to, role) => {
  const { subject, body } = application(role);
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
};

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
                {ACADEMY.email && <a className="text-link" href={mailto(ACADEMY.email, t)}>Apply by email <ArrowRight size={16} /></a>}
              </Reveal>
            ))}
          </ul>
          <Reveal className="cta-band">
            <div>
              <h2 className="display">Send us your profile.</h2>
              <p>{ACADEMY.email ? <>Email your CV to <b>{ACADEMY.email}</b>. Our team will contact you about available roles.</> : 'Our team will contact you about available roles.'}</p>
            </div>
            {ACADEMY.email ? (
              <div className="cta-actions">
                <a className="btn btn-ink btn-lg" href={mailto(ACADEMY.email, 'Coach')}><Mail size={18} /> Apply by email</a>
                <a className="btn btn-line-ink btn-lg" href={gmail(ACADEMY.email, 'Coach')} target="_blank" rel="noreferrer">Write in Gmail <ArrowRight size={18} /></a>
              </div>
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
