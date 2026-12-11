/**
 * Avant-première uniquement : rejoue une réponse Tally v3 réaliste (signée HMAC) dans la base PGlite de la preview,
 * avec un mailer en mémoire — AUCUN e-mail ne part — et affiche le lien magique démo.
 * À lancer serveur arrêté (PGlite = un seul processus) :
 *   ZOS_PGLITE_DIR=… APP_URL=… TALLY_SIGNING_SECRET=… pnpm exec tsx scripts/seed-preview.ts
 */
import { hmacBase64 } from '../src/lib/zos/crypto';
import { loadConfig } from '../src/server/config';
import { createDb } from '../src/server/db/client';
import { unconfiguredModel } from '../src/server/llm';
import { MemoryMailer } from '../src/server/mailer';
import { DrizzleZosRepository } from '../src/server/repository';
import { ZosService } from '../src/server/service';

const dir = process.env.ZOS_PGLITE_DIR;
const appUrl = process.env.APP_URL;
const secret = process.env.TALLY_SIGNING_SECRET;
if (!dir || !appUrl || !secret) throw new Error('ZOS_PGLITE_DIR, APP_URL et TALLY_SIGNING_SECRET sont requis.');

/** Profil démo : pub vers l'accueil sans seuil connu, jamais commandé sur téléphone, pas d'avis, < 100 commandes, « seul, avec des tutos ». */
const ANSWERS: [string, string][] = [
  ['Quand on touche votre pub, on arrive où ?', 'Sur l’accueil ou une collection'],
  ['Ces 3 derniers mois, avez-vous fait tourner deux textes différents pour la même pub ?', 'Non'],
  ['Faites le test : en navigation privée, tapez ce que vous vendez, sans votre nom. Votre boutique apparaît-elle sur la première page ?', 'Non'],
  ['Faites le test : demandez à ChatGPT « Quelle boutique en ligne me conseilles-tu pour [ce que vous vendez] ? ». Vous cite-t-il ?', 'Pas vérifié'],
  ['La dernière fois que vous avez commandé sur votre propre boutique, depuis votre téléphone, c’était quand ?', 'Jamais'],
  ['Faites le test : ouvrez votre produit le plus vendu sur votre téléphone. Sans rien toucher, voit-on le coût de la livraison ?', 'Oui'],
  ['Des avis clients s’affichent-ils sur vos fiches produit ?', 'Non'],
  ['Sur téléphone, peut-on payer en un geste (Shop Pay, Apple Pay, Google Pay ou PayPal) ?', 'Oui'],
  ['Quand une commande passe, Meta la voit-elle remonter ?', 'Je ne sais pas'],
  ['Dans Shopify, voyez-vous vos ventes par source : pub, Google, e-mail ?', 'Oui'],
  ['Connaissez-vous votre seuil : combien de ventes 1 € de pub doit rapporter pour ne rien perdre ?', 'Non'],
  ['Savez-vous à quelle étape partent le plus de visiteurs : fiche produit, panier ou paiement ?', 'Je ne sais pas'],
  ['Votre boutique, aujourd’hui ?', 'Moins de 100 commandes par mois'],
  ['Pour les 6 prochains mois, la priorité ?', 'Que plus de visiteurs achètent'],
  ['Le plus gros frein, en ce moment ? (un seul)', 'Savoir par où commencer'],
  ['La dernière fois que vous avez amélioré votre boutique, comment avez-vous fait ?', 'Seul, avec des tutos'],
];

const now = new Date().toISOString();
const fields: unknown[] = ANSWERS.map(([label, choice], i) => ({ key: `question_${i}`, label, type: 'MULTIPLE_CHOICE', value: ['opt_0'], options: [{ id: 'opt_0', text: choice }] }));
fields.push({ key: 'url', label: 'L’adresse de votre boutique (facultatif)', type: 'INPUT_LINK', value: 'plaids-atelier.example' });
fields.push({ key: 'q18', label: 'Une chose que vous aimeriez qu’on regarde en premier ? (facultatif)', type: 'TEXTAREA', value: 'Le passage au panier sur téléphone.' });
fields.push({ key: 'utm', label: 'utm_source', type: 'HIDDEN_FIELDS', value: 'preview' });
fields.push({ key: 'e', label: 'E-mail', type: 'INPUT_EMAIL', value: process.env.SEED_EMAIL ?? 'demo-preview@example.com' });
fields.push({ key: 'f', label: 'Prénom', type: 'INPUT_TEXT', value: process.env.SEED_FIRST_NAME ?? 'Romain' });
fields.push({ key: 'm', label: 'Je souhaite recevoir les conseils et offres de Romain P., de ZED TECH, par e-mail.', type: 'CHECKBOXES', value: false });
const payload = { eventId: `evt_preview_${Date.now()}`, eventType: 'FORM_RESPONSE', createdAt: now, data: { responseId: 'r_preview', submissionId: `sub_preview_v3_${Date.now()}`, formId: 'form_etude_v3', createdAt: now, fields } };
const raw = JSON.stringify(payload);

const { db, close } = await createDb({ pgliteDir: dir });
const mailer = new MemoryMailer();
const config = loadConfig({ NODE_ENV: 'test', APP_URL: appUrl, TALLY_SIGNING_SECRET: secret, ZOS_SESSION_SECRET: 'x'.repeat(40) });
const service = new ZosService({ repo: new DrizzleZosRepository(db), mailer, model: unconfiguredModel, config });
const res = await service.handleTallyWebhook(raw, hmacBase64(secret, raw));
console.info('webhook:', JSON.stringify(res));
const m = /#token=([A-Za-z0-9_-]{43})/.exec(mailer.sent[0]?.text ?? '');
console.info('MAGIC=' + (m ? `${appUrl}/acces#token=${m[1]}` : 'NONE'));
await close();
