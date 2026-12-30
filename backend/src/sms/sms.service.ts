import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';

/**
 * Sends one-time codes by SMS. Pick a provider with SMS_PROVIDER in backend/.env:
 *  - not set: phone codes are switched off and people log in with a password.
 *  - "console" (development only): the code is written to the server log instead of being sent.
 *  - "msg91":  MSG91_AUTH_KEY, MSG91_OTP_TEMPLATE_ID (a DLT-approved OTP template — required for SMS in India).
 *  - "twilio": TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM.
 */
@Injectable()
export class SmsService {
  private log = new Logger('SMS');

  get provider() {
    return (process.env.SMS_PROVIDER || '').toLowerCase();
  }

  /** Whether the website should offer phone codes at all. */
  get enabled() {
    if (this.provider === 'console') return process.env.NODE_ENV !== 'production';
    return this.provider === 'msg91' || this.provider === 'twilio';
  }

  async sendOtp(phone: string, code: string) {
    const text = `${code} is your Lansa Football Academy code. It expires in 5 minutes. Don't share it with anyone.`;

    if (this.provider === 'console') {
      if (process.env.NODE_ENV === 'production') {
        throw new ServiceUnavailableException('SMS is not set up yet. Please log in with your email and password.');
      }
      this.log.warn(`[dev only — not sent] ${phone}: ${text}`);
      return;
    }

    try {
      if (this.provider === 'msg91') {
        const url = new URL('https://control.msg91.com/api/v5/otp');
        url.searchParams.set('template_id', process.env.MSG91_OTP_TEMPLATE_ID || '');
        url.searchParams.set('mobile', phone.replace('+', ''));
        url.searchParams.set('otp', code);
        const res = await fetch(url, { method: 'POST', headers: { authkey: process.env.MSG91_AUTH_KEY || '' } });
        if (!res.ok) throw new Error(`MSG91 ${res.status}: ${await res.text()}`);
        return;
      }
      if (this.provider === 'twilio') {
        const sid = process.env.TWILIO_ACCOUNT_SID || '';
        const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
          method: 'POST',
          headers: {
            Authorization: 'Basic ' + Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN || ''}`).toString('base64'),
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: new URLSearchParams({ To: phone, From: process.env.TWILIO_FROM || '', Body: text }),
        });
        if (!res.ok) throw new Error(`Twilio ${res.status}: ${await res.text()}`);
        return;
      }
      throw new Error(`Unknown SMS_PROVIDER "${this.provider}"`);
    } catch (e) {
      this.log.error(`Could not send code to ${phone}: ${e.message}`);
      throw new ServiceUnavailableException('We couldn’t send the code right now. Please try again in a minute.');
    }
  }
}
