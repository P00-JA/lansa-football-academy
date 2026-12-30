import React from 'react';
import { PageHeader } from '../components/ui';
import { useAcademy } from '../lib/academy';

const UPDATED = '31 December 2026';

// Keep this in step with what the website actually stores and which services it uses (see DEPLOY.md).
export default function Privacy() {
  const ACADEMY = useAcademy();
  const contact = (
    <>
      {ACADEMY.email && <>email <a className="gold" href={`mailto:${ACADEMY.email}?subject=${encodeURIComponent('Privacy request')}`}>{ACADEMY.email}</a> or </>}
      call <a className="gold" href={`tel:${ACADEMY.phone}`}>{ACADEMY.phoneDisplay}</a>
    </>
  );
  return (
    <>
      <PageHeader kicker="Privacy" title={<>Your details, <span className="gold">explained.</span></>} intro="What Lansa Football Academy keeps about players and families, why we keep it, and how to have it changed or deleted." />
      <section className="section">
        <div className="wrap prose">
          <p className="muted">Last updated {UPDATED}</p>

          <h2>What we keep</h2>
          <ul>
            <li><b>When you enquire:</b> the player’s name and age, the parent or guardian’s name, a phone number, and an email address and message if you give them. We may add notes about calls and trial dates.</li>
            <li><b>When a player enrols:</b> name, date of birth, squad, parent or guardian’s name, phone number, email address, any medical notes you choose to share, and whether you allow photos.</li>
            <li><b>While they train with us:</b> attendance, marks, coach ratings and written feedback, match goals and awards, membership plan and dates.</li>
            <li><b>Payments:</b> the amount, date, how it was paid and the reference number. UPI payments happen in your own app. We never see your UPI PIN or bank login.</li>
            <li><b>Passwords</b> are stored in scrambled form. Nobody at the academy can read them.</li>
            <li><b>Coaches and staff:</b> name, email, phone number and role, plus the photo and description shown on the Coaches page.</li>
          </ul>

          <h2>Why we keep it</h2>
          <p>To reply to enquiries, run training and matches safely, follow each player’s progress, manage memberships and fees, and contact families. Medical notes are there so coaches can keep players safe. We don’t sell personal details or use them for advertising.</p>

          <h2>Players under 18</h2>
          <p>A parent or guardian must agree before we enrol anyone under 18. If you believe a child’s details were given to us without that agreement, contact us and we’ll remove them.</p>

          <h2>Who can see it</h2>
          <ul>
            <li><b>The player’s own account</b> shows their membership, payments, attendance and feedback.</li>
            <li><b>Coaches</b> see players in the squads they look after, including parent contact details and medical notes.</li>
            <li><b>Academy administrators</b> see all records, including payments.</li>
            <li><b>The public</b> can see match results, where players appear by first name and initial only, and photos in our gallery. Photos of a player are posted only if the family has allowed it, and you can change your mind at any time.</li>
            <li><b>Squad WhatsApp groups:</b> if you join one, other members can see your phone number.</li>
          </ul>

          <h2>Services we use</h2>
          <p>These companies store or process details for us so the website can work: Cloudflare (website), Render (server), Neon (database), Cloudinary (gallery photos) and Resend (emails to the academy). Fonts load from Google, which sees your internet address when they do. If you message us on WhatsApp, or email us, those services’ own privacy policies apply. Some of these companies store information outside India.</p>

          <h2>Cookies and tracking</h2>
          <p>We don’t use advertising or tracking cookies. Your browser keeps you logged in and remembers our contact details. Logging out removes the login.</p>

          <h2>How long we keep it</h2>
          <p>We keep a player’s records while they’re a member and afterwards in case they return, until you ask us to delete them. When we delete a player we keep only the plan, amount, dates, method and reference number of past payments for our accounts, without the player’s name or contact details. Copies may stay in our database provider’s backups for a short time before they expire.</p>

          <h2>Your choices</h2>
          <p>You, or a parent or guardian for a player under 18, can ask us to:</p>
          <ul>
            <li>show you the details we hold</li>
            <li>correct anything that’s wrong</li>
            <li>stop using photos of the player and take down ones already posted</li>
            <li>withdraw your agreement and delete the player’s details. We can’t run a membership without them, so this ends it</li>
          </ul>
          <p>To do any of these, or to raise a concern, {contact}. We may check who you are first, to protect the player. If we can’t settle a concern, you may be able to complain to the Data Protection Board of India.</p>

          <h2>Changes</h2>
          <p>If we change how we use personal details, we’ll update this page and its date.</p>
        </div>
      </section>
    </>
  );
}
