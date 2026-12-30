import { Injectable, Logger } from '@nestjs/common';

/**
 * Emails the academy through Resend's HTTP API (free tier; works on hosts that block SMTP).
 * Set RESEND_API_KEY and ENQUIRY_EMAIL_TO to switch it on. Enquiries are always saved for the admin page either way.
 */
@Injectable()
export class MailService {
  private log = new Logger('Mail');

  get enabled() {
    return !!(process.env.RESEND_API_KEY && process.env.ENQUIRY_EMAIL_TO);
  }

  /** Never throws: a mail problem must not lose or block an enquiry. */
  async notifyAcademy(subject: string, text: string, replyTo?: string | null) {
    if (!this.enabled) {
      this.log.warn('Enquiry email not sent: RESEND_API_KEY / ENQUIRY_EMAIL_TO are not set.');
      return;
    }
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM || 'Lansa Football Academy <onboarding@resend.dev>',
          to: process.env.ENQUIRY_EMAIL_TO.split(',').map((s) => s.trim()).filter(Boolean),
          subject: subject.replace(/[\r\n]+/g, ' '),
          text,
          ...(replyTo ? { reply_to: replyTo } : {}),
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) this.log.error(`Enquiry email failed ${res.status}: ${await res.text()}`);
    } catch (e) {
      this.log.error(`Enquiry email failed: ${(e as Error).message}`);
    }
  }
}
