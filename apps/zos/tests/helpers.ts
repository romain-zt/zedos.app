import { hmacBase64 } from '@/lib/zos/crypto';
import { loadConfig } from '@/server/config';
import { createDb } from '@/server/db/client';
import type { HookModel } from '@/server/llm';
import { unconfiguredModel } from '@/server/llm';
import { MemoryMailer } from '@/server/mailer';
import { DrizzleZosRepository } from '@/server/repository';
import { ZosService } from '@/server/service';

export const SECRET = 'tally-test-secret';

export async function makeService(opts: { model?: HookModel; now?: () => Date; env?: Record<string, string> } = {}) {
  const { db, close } = await createDb({ pgliteDir: 'memory://' });
  const repo = new DrizzleZosRepository(db);
  const mailer = new MemoryMailer();
  const config = loadConfig({ NODE_ENV: 'test', APP_URL: 'https://zedos.app', TALLY_SIGNING_SECRET: SECRET, ZOS_SESSION_SECRET: 'x'.repeat(40), ...opts.env });
  const service = new ZosService({ repo, mailer, model: opts.model ?? unconfiguredModel, config, ...(opts.now ? { now: opts.now } : {}) });
  return { service, repo, mailer, config, close };
}

type Choice = string;

/** Libellés v3 (orchestration v3 §3). */
export const LABELS: Record<string, string> = {
  q1: 'Quand on touche votre pub, on arrive où ?',
  q2: 'Ces 3 derniers mois, avez-vous fait tourner deux textes différents pour la même pub ?',
  q3: 'Faites le test : en navigation privée, tapez ce que vous vendez, sans votre nom. Votre boutique apparaît-elle sur la première page ?',
  q4: 'Faites le test : demandez à ChatGPT « Quelle boutique en ligne me conseilles-tu pour [ce que vous vendez] ? ». Vous cite-t-il ?',
  q5: 'La dernière fois que vous avez commandé sur votre propre boutique, depuis votre téléphone, c’était quand ?',
  q6: 'Faites le test : ouvrez votre produit le plus vendu sur votre téléphone. Sans rien toucher, voit-on le coût de la livraison ?',
  q7: 'Des avis clients s’affichent-ils sur vos fiches produit ?',
  q8: 'Sur téléphone, peut-on payer en un geste (Shop Pay, Apple Pay, Google Pay ou PayPal) ?',
  q9: 'Quand une commande passe, Meta la voit-elle remonter ?',
  q10: 'Dans Shopify, voyez-vous vos ventes par source : pub, Google, e-mail ?',
  q11: 'Connaissez-vous votre seuil : combien de ventes 1 € de pub doit rapporter pour ne rien perdre ?',
  q12: 'Savez-vous à quelle étape partent le plus de visiteurs : fiche produit, panier ou paiement ?',
};

export const STUDY_LABELS = {
  q13: 'Votre boutique, aujourd’hui ?',
  q14: 'Pour les 6 prochains mois, la priorité ?',
  q15: 'Le plus gros frein, en ce moment ? (un seul)',
  q16: 'La dernière fois que vous avez amélioré votre boutique, comment avez-vous fait ?',
  q17: 'L’adresse de votre boutique (facultatif)',
  q18: 'Une chose que vous aimeriez qu’on regarde en premier ? (facultatif)',
} as const;

/** Construit un payload Tally réaliste (choix envoyés en IDs d'options). */
export function tallyPayload(
  answers: Partial<Record<string, Choice>>,
  extra: { submissionId?: string; email?: string | null; firstName?: string; optIn?: boolean; calc?: Record<string, number>; study?: Partial<Record<keyof typeof STUDY_LABELS, string>>; labels?: Record<string, string> } = {},
) {
  const labels = extra.labels ?? LABELS;
  const fields: unknown[] = Object.entries(answers).map(([q, choice], i) => {
    const opts: Choice[] = ['Oui', 'Non', 'Je ne sais pas', 'Pas de pub', 'Pas testé', 'Pas vérifié'];
    if (choice && !opts.includes(choice)) opts.push(choice);
    return { key: `question_${i}`, label: labels[q], type: 'MULTIPLE_CHOICE', value: [`opt_${opts.indexOf(choice as Choice)}`], options: opts.map((t, j) => ({ id: `opt_${j}`, text: t })) };
  });
  for (const [k, v] of Object.entries(extra.study ?? {})) {
    fields.push({ key: `s_${k}`, label: STUDY_LABELS[k as keyof typeof STUDY_LABELS], type: k === 'q17' ? 'INPUT_LINK' : k === 'q18' ? 'TEXTAREA' : 'MULTIPLE_CHOICE', value: v });
  }
  fields.push({ key: 'h1', label: 'utm_source', type: 'HIDDEN_FIELDS', value: 'cold' });
  fields.push({ key: 'h2', label: 'utm_campaign', type: 'HIDDEN_FIELDS', value: 'etude-ecommerce-s1' });
  for (const [k, v] of Object.entries(extra.calc ?? {})) fields.push({ key: `c_${k}`, label: k, type: 'CALCULATED_FIELDS', value: v });
  if (extra.email !== null) fields.push({ key: 'e', label: 'E-mail', type: 'INPUT_EMAIL', value: extra.email ?? 'Camille@MaBoutique.fr' });
  fields.push({ key: 'f', label: 'Prénom', type: 'INPUT_TEXT', value: extra.firstName ?? 'Camille' });
  fields.push({ key: 'm', label: 'Je souhaite recevoir les conseils et offres de Romain P., de ZED TECH, par e-mail.', type: 'CHECKBOXES', value: extra.optIn ?? false });
  if (!extra.study) fields.push({ key: 'q18', label: STUDY_LABELS.q18, type: 'TEXTAREA', value: 'Super étude' });
  return { eventId: 'evt_1', eventType: 'FORM_RESPONSE', createdAt: '2026-12-14T09:00:00.000Z', data: { responseId: 'r1', submissionId: extra.submissionId ?? 'sub_1', formId: 'form_etude', createdAt: '2026-12-14T09:00:00.000Z', fields } };
}

export function signed(payload: unknown) {
  const raw = JSON.stringify(payload);
  return { raw, signature: hmacBase64(SECRET, raw) };
}

export const ALL = (c: Choice) => Object.fromEntries(Object.keys(LABELS).map((k) => [k, c])) as Record<keyof typeof LABELS, Choice>;

/** Extrait le jeton du lien envoyé par e-mail (fragment #token=). */
export function tokenFromMail(text: string): string {
  const m = /#token=([A-Za-z0-9_-]{43})/.exec(text);
  if (!m?.[1]) throw new Error('no token in mail');
  return m[1];
}
