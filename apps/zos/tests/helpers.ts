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

type Choice = 'Oui' | 'Non' | 'Je ne sais pas' | 'Pas de pub' | 'Pas testé';

const LABELS: Record<string, string> = {
  q1: "Vos pubs mènent-elles à une page faite pour elles, plutôt qu'à l'accueil ou au catalogue ?",
  q2: 'Ces trois derniers mois, avez-vous comparé deux versions d’une même pub ?',
  q3: 'Quand on cherche ce que vous vendez sur Google, sans votre nom, vous trouve-t-on en première page ?',
  q4: 'Quand on demande à ChatGPT une boutique comme la vôtre, vous cite-t-il ?',
  q5: 'Ce mois-ci, avez-vous passé une commande de bout en bout sur votre téléphone ?',
  q6: 'Le prix et les frais de livraison se voient-ils avant le panier ?',
  q7: 'Des avis clients figurent-ils sur la fiche produit ?',
  q8: 'Peut-on payer en un geste, avec Apple Pay, Google Pay ou PayPal ?',
  q9: 'Vos outils de mesure (pixel Meta, Google Analytics) sont-ils installés et vérifiés ?',
  q10: 'Suivez-vous vos ventes par source : pub, Google, réseaux, e-mail ?',
  q11: 'Savez-vous combien vous rapporte un euro de pub ?',
  q12: 'Savez-vous où vos visiteurs abandonnent : avant le panier, au panier ou au paiement ?',
};

/** Construit un payload Tally réaliste (choix envoyés en IDs d'options). */
export function tallyPayload(answers: Partial<Record<keyof typeof LABELS, Choice>>, extra: { submissionId?: string; email?: string | null; firstName?: string; optIn?: boolean; calc?: Record<string, number> } = {}) {
  const fields: unknown[] = Object.entries(answers).map(([q, choice], i) => {
    const opts: Choice[] = ['Oui', 'Non', 'Je ne sais pas', 'Pas de pub', 'Pas testé'];
    return { key: `question_${i}`, label: LABELS[q], type: 'MULTIPLE_CHOICE', value: [`opt_${opts.indexOf(choice as Choice)}`], options: opts.map((t, j) => ({ id: `opt_${j}`, text: t })) };
  });
  fields.push({ key: 'h1', label: 'utm_source', type: 'HIDDEN_FIELDS', value: 'cold' });
  fields.push({ key: 'h2', label: 'utm_campaign', type: 'HIDDEN_FIELDS', value: 'etude-ecommerce-s1' });
  for (const [k, v] of Object.entries(extra.calc ?? {})) fields.push({ key: `c_${k}`, label: k, type: 'CALCULATED_FIELDS', value: v });
  if (extra.email !== null) fields.push({ key: 'e', label: 'E-mail', type: 'INPUT_EMAIL', value: extra.email ?? 'Camille@MaBoutique.fr' });
  fields.push({ key: 'f', label: 'Prénom', type: 'INPUT_TEXT', value: extra.firstName ?? 'Camille' });
  fields.push({ key: 'm', label: 'Je souhaite recevoir les conseils et offres de Romain P., de ZED TECH, par e-mail.', type: 'CHECKBOXES', value: extra.optIn ?? false });
  fields.push({ key: 'q17', label: 'Un commentaire ? (facultatif)', type: 'TEXTAREA', value: 'Super étude' });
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
