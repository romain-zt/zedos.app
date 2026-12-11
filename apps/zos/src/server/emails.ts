import { PILLARS, type Pillar } from '@/lib/zos/questions';
import type { Constat } from '@/lib/zos/constats';
import { FICHE_SIGNOFF, SEQUENCE_ANNOUNCE } from '@/lib/zos/sequence';
import type { MailMessage } from './mailer';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

/** E-mail texte + HTML sobre : aucune image, aucun pixel, aucun lien de suivi. */
export function accessEmail(input: {
  email: string;
  firstName: string | null;
  scores: Record<Pillar, { points: number; max: number }>;
  constats: Constat[];
  accessUrl: string;
  unsubscribeUrl: string;
  ttlDays: number;
  kind: 'report' | 'relogin';
  ttlMinutes?: number;
}): MailMessage {
  const hello = input.firstName ? `Bonjour ${input.firstName},` : 'Bonjour,';
  const validity = input.kind === 'report' ? `${input.ttlDays} jours` : `${input.ttlMinutes ?? 30} minutes`;
  const lines =
    input.kind === 'report'
      ? [
          hello, '',
          'Merci d’avoir répondu. Voici votre résultat, tel que vous l’avez vu à l’écran, et la suite.', '',
          'Vos trois étapes',
          ...(Object.keys(PILLARS) as Pillar[]).map((p) => `${PILLARS[p]} : ${input.scores[p].points} sur ${input.scores[p].max}`), '',
          'Vous avez fait 3 étapes sur 10 : le diagnostic. La 4e, c’est votre point n° 1.', '',
          ...(input.constats[0]
            ? ['Par où commencer : le point n° 1', input.constats[0].text, `Test ${input.constats[0].testDuration} : ${input.constats[0].test}`, '']
            : ['Rien à corriger en priorité sur ces points. On vous le dit.', '']),
          'Ensuite', SEQUENCE_ANNOUNCE, '',
          `Votre tableau de bord (score et priorités déjà dedans), sans mot de passe — lien valable ${validity}, utilisable une fois :`,
          input.accessUrl, '',
          FICHE_SIGNOFF,
        ]
      : [hello, '', `Voici votre lien d’accès à votre tableau de bord, valable ${validity} et utilisable une fois :`, input.accessUrl, '', 'Vous n’avez rien demandé ? Ignorez ce message : rien ne se passe sans clic.'];
  lines.push('', 'Ne plus recevoir d’e-mails, ou supprimer vos données en un clic :', input.unsubscribeUrl, '', '— Romain, ZED TECH');
  const text = lines.join('\n');
  const html = `<!doctype html><html lang="fr"><body style="font-family:system-ui,sans-serif;line-height:1.6;color:#0f1a1b">${lines
    .map((l) => (l.startsWith('http') ? `<p><a href="${esc(l)}">${esc(l)}</a></p>` : l ? `<p style="margin:0 0 4px">${esc(l)}</p>` : '<br>'))
    .join('')}</body></html>`;
  return {
    to: { email: input.email, name: input.firstName },
    subject: input.kind === 'report' ? (input.firstName ? `${input.firstName}, votre boutique étape par étape` : 'Votre boutique, étape par étape') : 'Votre lien d’accès au tableau de bord',
    text,
    html,
    unsubscribeUrl: input.unsubscribeUrl,
  };
}
