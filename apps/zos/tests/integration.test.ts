import { afterEach, describe, expect, it } from 'vitest';
import { OpenAiCompatibleModel } from '@/server/llm';
import { setServiceForTests } from '@/server/container';
import { POST as tallyRoute } from '@/app/api/webhooks/tally/route';
import { ALL, makeService, signed, tallyPayload, tokenFromMail } from './helpers';

const closers: (() => Promise<void>)[] = [];
afterEach(async () => {
  setServiceForTests(null);
  while (closers.length) await closers.pop()?.();
});

async function setup(opts: Parameters<typeof makeService>[0] = {}) {
  const ctx = await makeService(opts);
  closers.push(ctx.close);
  return ctx;
}

async function submit(ctx: Awaited<ReturnType<typeof setup>>, payload = tallyPayload({ ...ALL('Oui'), q6: 'Non', q8: 'Je ne sais pas' })) {
  const { raw, signature } = signed(payload);
  return ctx.service.handleTallyWebhook(raw, signature);
}

describe('Webhook Tally (contrat)', () => {
  it('refuse une signature invalide (401) sans rien écrire', async () => {
    const ctx = await setup();
    const { raw } = signed(tallyPayload(ALL('Oui')));
    expect((await ctx.service.handleTallyWebhook(raw, 'bad')).status).toBe(401);
    expect(await ctx.repo.findResponseBySubmissionId('sub_1')).toBeNull();
  });

  it('crée la réponse, le compte, et envoie un seul e-mail ; idempotent sur submissionId', async () => {
    const ctx = await setup();
    const r1 = await submit(ctx);
    expect(r1).toEqual({ status: 200, body: { ok: true, duplicate: false, emailed: true } });
    const r2 = await submit(ctx);
    expect(r2.body).toMatchObject({ duplicate: true, emailed: false });
    expect(ctx.mailer.sent).toHaveLength(1);
    const mail = ctx.mailer.sent[0]!;
    expect(mail.to.email).toBe('camille@maboutique.fr');
    expect(mail.text).toContain('https://zedos.app/acces#token=');
    expect(mail.text).toContain('Votre boutique sur téléphone : 2 sur 4');
    expect(mail.html).not.toMatch(/<img/i);
    expect(mail.unsubscribeUrl).toMatch(/^https:\/\/zedos\.app\/desinscription\?t=/);
    const stored = await ctx.repo.findResponseBySubmissionId('sub_1');
    expect(stored?.priorities).toEqual(['x_frais_et_paiement']);
    expect(stored).not.toHaveProperty('rawPayload');
  });

  it('route POST /api/webhooks/tally : HMAC vérifié via l’en-tête Tally-Signature', async () => {
    const ctx = await setup();
    setServiceForTests(ctx.service);
    const { raw, signature } = signed(tallyPayload(ALL('Non'), { submissionId: 'sub_route' }));
    const ok = await tallyRoute(new Request('https://zedos.app/api/webhooks/tally', { method: 'POST', body: raw, headers: { 'tally-signature': signature } }));
    expect(ok.status).toBe(200);
    const ko = await tallyRoute(new Request('https://zedos.app/api/webhooks/tally', { method: 'POST', body: raw, headers: { 'tally-signature': 'x' } }));
    expect(ko.status).toBe(401);
  });

  it('sans e-mail : réponse enregistrée pour l’étude, aucun compte ni e-mail', async () => {
    const ctx = await setup();
    const r = await submit(ctx, tallyPayload(ALL('Oui'), { email: null }));
    expect(r.body).toMatchObject({ emailed: false });
    expect(ctx.mailer.sent).toHaveLength(0);
  });
});

describe('Lien magique', () => {
  it('usage unique, crée une session ; la session authentifie', async () => {
    const ctx = await setup();
    await submit(ctx);
    const token = tokenFromMail(ctx.mailer.sent[0]!.text);
    const s = await ctx.service.consumeMagicLink(token);
    expect(s).not.toBeNull();
    expect(await ctx.service.consumeMagicLink(token)).toBeNull();
    const account = await ctx.service.authenticate(s!.sessionToken);
    expect(account?.email).toBe('camille@maboutique.fr');
    await ctx.service.logout(s!.sessionToken);
    expect(await ctx.service.authenticate(s!.sessionToken)).toBeNull();
  });

  it('expire après 7 jours ; lien redemandé expire après 30 minutes', async () => {
    let now = new Date('2026-12-14T09:00:00Z');
    const ctx = await setup({ now: () => now });
    await submit(ctx);
    const token = tokenFromMail(ctx.mailer.sent[0]!.text);
    now = new Date('2026-12-21T09:00:01Z');
    expect(await ctx.service.consumeMagicLink(token)).toBeNull();

    await ctx.service.requestLink('CAMILLE@maboutique.fr ');
    const relogin = tokenFromMail(ctx.mailer.sent[1]!.text);
    expect(ctx.mailer.sent[1]!.text).toContain('30 minutes');
    now = new Date(now.getTime() + 31 * 60 * 1000);
    expect(await ctx.service.consumeMagicLink(relogin)).toBeNull();
  });

  it('jeton mal formé ou inconnu rejeté', async () => {
    const ctx = await setup();
    expect(await ctx.service.consumeMagicLink('abc')).toBeNull();
    expect(await ctx.service.consumeMagicLink('A'.repeat(43))).toBeNull();
    expect(await ctx.service.consumeMagicLink(undefined)).toBeNull();
  });

  it('demande de lien : silencieuse pour un e-mail inconnu, plafonnée à 3/heure', async () => {
    const ctx = await setup();
    await ctx.service.requestLink('inconnu@example.com');
    expect(ctx.mailer.sent).toHaveLength(0);
    await submit(ctx);
    for (let i = 0; i < 5; i++) await ctx.service.requestLink('camille@maboutique.fr');
    expect(ctx.mailer.sent).toHaveLength(1 + 3);
  });
});

async function signedIn(opts: Parameters<typeof makeService>[0] = {}) {
  const ctx = await setup(opts);
  await submit(ctx);
  const s = await ctx.service.consumeMagicLink(tokenFromMail(ctx.mailer.sent[0]!.text));
  const account = (await ctx.service.authenticate(s!.sessionToken))!;
  return { ...ctx, account };
}

describe('Tableau de bord', () => {
  it('pré-rempli : score, 3/10, constats ; étapes 4–10 persistées, 1–3 verrouillées', async () => {
    const ctx = await signedIn();
    let d = await ctx.service.dashboard(ctx.account);
    expect(d.doneCount).toBe(3);
    expect(d.score?.pillars.p2).toMatchObject({ points: 2, max: 4 });
    expect(d.constats.map((c) => c.id)).toEqual(['x_frais_et_paiement']);
    expect(await ctx.service.toggleStep(ctx.account, 2, false)).toEqual({ ok: false, error: 'locked_step' });
    await ctx.service.toggleStep(ctx.account, 4, true);
    await ctx.service.toggleStep(ctx.account, 7, true);
    d = await ctx.service.dashboard(ctx.account);
    expect(d.doneCount).toBe(5);
    await ctx.service.toggleStep(ctx.account, 7, false);
    expect((await ctx.service.dashboard(ctx.account)).doneCount).toBe(4);
  });
});

describe('Tableau de bord v3 : point n° 1, porte, fiches', () => {
  const v3 = tallyPayload(
    { ...ALL('Oui'), q1: 'Sur l’accueil ou une collection', q11: 'Non', q5: 'Jamais', q7: 'Non', q3: 'Pas vérifié' },
    { submissionId: 'sub_v3', study: { q13: 'Moins de 100 commandes par mois', q14: 'Que plus de visiteurs achètent', q15: 'Le temps', q16: 'Seul, avec des tutos', q17: 'maboutique.fr', q18: 'Le panier sur téléphone' } },
  );

  it('constats croisés, porte, calendrier J0/J+2/J+4/J+7 avec envois coupés ; e-mail J0 = point n° 1 seul', async () => {
    const ctx = await setup();
    await submit(ctx, v3);
    const mail = ctx.mailer.sent[0]!;
    expect(mail.text).toContain('Par où commencer : le point n° 1');
    expect(mail.text).toContain('une fiche tous les 2 jours, 4 en tout');
    expect(mail.text).toContain('Répondez à ce mail avec une capture');
    const s = await ctx.service.consumeMagicLink(tokenFromMail(mail.text));
    const account = (await ctx.service.authenticate(s!.sessionToken))!;
    const d = await ctx.service.dashboard(account);
    expect(d.constats.map((c) => c.id)).toEqual(['x_accueil_sans_seuil', 'x_jamais_commande', 'q7_avis']);
    expect(d.porte).toMatch(/sans développeur/);
    expect(d.smallShop).toBe(true);
    expect(d.fiches.emailsEnabled).toBe(false);
    expect(d.fiches.items.map((f) => [f.day, f.fiche])).toEqual([[0, 3], [2, 2], [4, 1], [7, 4]]);
  });

  it('« C’est fait » sur le point n° 1 coche l’étape 4 ; « Ça ne s’applique pas » est enregistré ; annuler décoche', async () => {
    const ctx = await setup();
    await submit(ctx, v3);
    const s = await ctx.service.consumeMagicLink(tokenFromMail(ctx.mailer.sent[0]!.text));
    const account = (await ctx.service.authenticate(s!.sessionToken))!;
    expect(await ctx.service.setPointState(account, 'x_accueil_sans_seuil', 'fait')).toEqual({ ok: true });
    let d = await ctx.service.dashboard(account);
    expect(d.pointStates).toEqual({ x_accueil_sans_seuil: 'fait' });
    expect(d.doneCount).toBe(4);
    expect(d.steps[3]).toMatchObject({ key: 4, done: true });
    await ctx.service.setPointState(account, 'q7_avis', 'non_applicable');
    d = await ctx.service.dashboard(account);
    expect(d.pointStates.q7_avis).toBe('non_applicable');
    expect(d.doneCount).toBe(4);
    await ctx.service.setPointState(account, 'x_accueil_sans_seuil', null);
    d = await ctx.service.dashboard(account);
    expect(d.doneCount).toBe(3);
    expect(await ctx.service.setPointState(account, 'q99_inconnu', 'fait')).toEqual({ ok: false, error: 'unknown_point' });
    expect(await ctx.service.setPointState(account, 'q7_avis', 'peut-etre')).toEqual({ ok: false, error: 'invalid_input' });
  });

  it('suppression : URL et texte libre effacés de la réponse anonymisée', async () => {
    const ctx = await setup();
    await submit(ctx, v3);
    const s = await ctx.service.consumeMagicLink(tokenFromMail(ctx.mailer.sent[0]!.text));
    const account = (await ctx.service.authenticate(s!.sessionToken))!;
    await ctx.service.setPointState(account, 'q7_avis', 'fait');
    await ctx.service.deleteAccount(account);
    const resp = await ctx.repo.findResponseBySubmissionId('sub_v3');
    expect(resp?.study).not.toHaveProperty('q17_url');
    expect(resp?.study).not.toHaveProperty('q18_regarder');
    expect(resp?.study).toHaveProperty('q13_taille');
  });
});

describe('Générateur d’accroches', () => {
  it('mode démo sans LLM, quota 10/jour par compte', async () => {
    const ctx = await signedIn();
    for (let i = 0; i < 10; i++) {
      const r = await ctx.service.generateHook({ text: 'Bougies parfumées artisanales', style: 'direct', account: ctx.account, ip: '1.1.1.1' });
      expect(r.ok && r.result.mode).toBe('demo');
    }
    const blocked = await ctx.service.generateHook({ text: 'Bougies parfumées artisanales', style: 'direct', account: ctx.account, ip: '1.1.1.1' });
    expect(blocked).toMatchObject({ ok: false, status: 429, quota: { used: 10, limit: 10 } });
  });

  it('quota remis à zéro à minuit (Paris) ; essai sans compte limité à 3, sans stocker le texte', async () => {
    let now = new Date('2026-12-14T21:00:00Z');
    const ctx = await setup({ now: () => now });
    for (let i = 0; i < 3; i++) await ctx.service.generateHook({ text: 'Café de spécialité torréfié', style: 'recit', account: null, ip: '9.9.9.9' });
    expect(await ctx.service.generateHook({ text: 'Café de spécialité torréfié', style: 'recit', account: null, ip: '9.9.9.9' })).toMatchObject({ status: 429 });
    expect((await ctx.service.generateHook({ text: 'Café de spécialité torréfié', style: 'recit', account: null, ip: '8.8.8.8' })).ok).toBe(true);
    now = new Date('2026-12-14T23:00:01Z');
    expect((await ctx.service.generateHook({ text: 'Café de spécialité torréfié', style: 'recit', account: null, ip: '9.9.9.9' })).ok).toBe(true);
  });

  it('LLM OpenAI-compatible : PII retirées avant le prompt ; repli démo si erreur', async () => {
    const prompts: string[] = [];
    const fakeFetch = (async (_url: string, init: RequestInit) => {
      prompts.push(String(init.body));
      return new Response(JSON.stringify({ choices: [{ message: { content: '{"accroche":"Une bougie qui tient la soirée.","chapeau":"Cire de colza, coulée à Lyon."}' } }] }), { status: 200 });
    }) as unknown as typeof fetch;
    const model = new OpenAiCompatibleModel({ baseUrl: 'https://llm.example/v1', apiKey: 'k', model: 'local', timeoutMs: 1000 }, fakeFetch);
    const ctx = await signedIn({ model });
    const r = await ctx.service.generateHook({ text: 'Bougies, contact camille@maboutique.fr ou 06 12 34 56 78', style: 'emotion', account: ctx.account, ip: '1.1.1.1' });
    expect(r.ok && r.result).toMatchObject({ mode: 'ai', accroche: 'Une bougie qui tient la soirée.' });
    expect(r.ok && r.redactions).toBe(2);
    expect(prompts[0]).not.toMatch(/camille@|06 12/);

    const failing = new OpenAiCompatibleModel({ baseUrl: 'https://llm.example/v1', model: 'local', timeoutMs: 1000 }, (async () => new Response('', { status: 503 })) as unknown as typeof fetch);
    const ctx2 = await signedIn({ model: failing });
    const r2 = await ctx2.service.generateHook({ text: 'Sac cabas en cuir végétal', style: 'direct', account: ctx2.account, ip: '1.1.1.1' });
    expect(r2.ok && r2.result.mode).toBe('demo');
  });

  it('valide style et longueur', async () => {
    const ctx = await setup();
    expect(await ctx.service.generateHook({ text: 'ok', style: 'direct', account: null, ip: 'x' })).toMatchObject({ status: 400 });
    expect(await ctx.service.generateHook({ text: 'Bougies parfumées', style: 'hypnose', account: null, ip: 'x' })).toMatchObject({ status: 400 });
  });
});

describe('RGPD', () => {
  it('export JSON complet puis suppression : compte, sessions, générations effacés ; réponse anonymisée', async () => {
    const ctx = await signedIn();
    await ctx.service.generateHook({ text: 'Bougies parfumées artisanales', style: 'direct', account: ctx.account, ip: '1.1.1.1' });
    await ctx.service.toggleStep(ctx.account, 4, true);
    const exp = await ctx.service.exportAccount(ctx.account);
    expect(exp.account.email).toBe('camille@maboutique.fr');
    expect(exp.studyResponses).toHaveLength(1);
    expect(exp.generations).toHaveLength(1);
    expect(exp.steps).toEqual([{ key: 4, doneAt: expect.any(Date) }]);
    expect(JSON.stringify(exp)).not.toMatch(/token|hash/i);

    await ctx.service.deleteAccount(ctx.account);
    expect(await ctx.repo.findAccountByEmail('camille@maboutique.fr')).toBeNull();
    expect(await ctx.repo.generationsFor(ctx.account.id, 10)).toHaveLength(0);
    const resp = await ctx.repo.findResponseBySubmissionId('sub_1');
    expect(resp?.accountId).toBeNull();
    expect(resp?.anonymizedAt).toBeInstanceOf(Date);
    expect(resp?.study).not.toHaveProperty('q17_commentaire');
    expect(resp?.utm).toEqual({});
  });

  it('lien e-mail 1 clic : désinscription puis suppression', async () => {
    const ctx = await setup();
    await submit(ctx, tallyPayload(ALL('Oui'), { optIn: true }));
    expect((await ctx.repo.findAccountByEmail('camille@maboutique.fr'))?.marketingOptIn).toBe(true);
    const t = new URL(ctx.mailer.sent[0]!.unsubscribeUrl!).searchParams.get('t');
    expect(await ctx.service.emailAction(t, 'unsubscribe')).toBe(true);
    const acc = await ctx.repo.findAccountByEmail('camille@maboutique.fr');
    expect(acc).toMatchObject({ emailOptOut: true, marketingOptIn: false });
    expect(await ctx.service.emailAction(t, 'delete')).toBe(true);
    expect(await ctx.repo.findAccountByEmail('camille@maboutique.fr')).toBeNull();
    expect(await ctx.service.emailAction('bad', 'delete')).toBe(false);
  });

  it('opt-in marketing : non coché par défaut, jamais retiré implicitement par un nouveau formulaire', async () => {
    const ctx = await setup();
    await submit(ctx, tallyPayload(ALL('Oui'), { submissionId: 'a', optIn: false }));
    expect((await ctx.repo.findAccountByEmail('camille@maboutique.fr'))?.marketingOptIn).toBe(false);
    await submit(ctx, tallyPayload(ALL('Oui'), { submissionId: 'b', optIn: true }));
    await submit(ctx, tallyPayload(ALL('Oui'), { submissionId: 'c', optIn: false }));
    expect((await ctx.repo.findAccountByEmail('camille@maboutique.fr'))?.marketingOptIn).toBe(true);
  });
});
