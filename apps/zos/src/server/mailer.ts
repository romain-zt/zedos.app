import type { Config } from './config';

export interface MailMessage {
  to: { email: string; name?: string | null | undefined };
  subject: string;
  text: string;
  html: string;
  /** URL de désinscription en 1 clic (RFC 8058). */
  unsubscribeUrl?: string;
}

export interface Mailer {
  readonly provider: string;
  send(msg: MailMessage): Promise<void>;
}

const unsubHeaders = (url?: string): Record<string, string> =>
  url ? { 'List-Unsubscribe': `<${url}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } : {};

/** Brevo (API transactionnelle). Penser à couper le suivi des ouvertures/clics dans le compte : aucun pixel n'est ajouté ici. */
export class BrevoMailer implements Mailer {
  readonly provider = 'brevo';
  constructor(private readonly apiKey: string, private readonly from: { email: string; name: string }, private readonly fetchImpl: typeof fetch = fetch) {}
  async send(msg: MailMessage) {
    const res = await this.fetchImpl('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': this.apiKey, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: this.from,
        to: [{ email: msg.to.email, ...(msg.to.name ? { name: msg.to.name } : {}) }],
        subject: msg.subject,
        htmlContent: msg.html,
        textContent: msg.text,
        headers: unsubHeaders(msg.unsubscribeUrl),
      }),
    });
    if (!res.ok) throw new Error(`Brevo send failed: HTTP ${res.status}`);
  }
}

/** Resend. Le suivi des ouvertures/clics est un réglage de domaine : le laisser désactivé. */
export class ResendMailer implements Mailer {
  readonly provider = 'resend';
  constructor(private readonly apiKey: string, private readonly from: { email: string; name: string }, private readonly fetchImpl: typeof fetch = fetch) {}
  async send(msg: MailMessage) {
    const res = await this.fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${this.apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: `${this.from.name} <${this.from.email}>`,
        to: [msg.to.email],
        subject: msg.subject,
        html: msg.html,
        text: msg.text,
        headers: unsubHeaders(msg.unsubscribeUrl),
      }),
    });
    if (!res.ok) throw new Error(`Resend send failed: HTTP ${res.status}`);
  }
}

/** Développement : écrit l'e-mail dans les logs du serveur local. Refuse de tourner en production. */
export class ConsoleMailer implements Mailer {
  readonly provider = 'console';
  async send(msg: MailMessage) {
    console.info(`[zos:mail:console] to=${msg.to.email} subject="${msg.subject}"\n${msg.text}`);
  }
}

/** Tests : garde les messages en mémoire. */
export class MemoryMailer implements Mailer {
  readonly provider = 'memory';
  readonly sent: MailMessage[] = [];
  async send(msg: MailMessage) {
    this.sent.push(msg);
  }
}

export function createMailer(cfg: Config): Mailer {
  const from = { email: cfg.MAIL_FROM_EMAIL, name: cfg.MAIL_FROM_NAME };
  switch (cfg.MAILER_PROVIDER) {
    case 'brevo':
      if (!cfg.BREVO_API_KEY) throw new Error('MAILER_PROVIDER=brevo requires BREVO_API_KEY');
      return new BrevoMailer(cfg.BREVO_API_KEY, from);
    case 'resend':
      if (!cfg.RESEND_API_KEY) throw new Error('MAILER_PROVIDER=resend requires RESEND_API_KEY');
      return new ResendMailer(cfg.RESEND_API_KEY, from);
    case 'console':
      if (cfg.NODE_ENV === 'production') throw new Error('MAILER_PROVIDER=console is not allowed in production');
      return new ConsoleMailer();
  }
}
