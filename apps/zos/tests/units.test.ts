import { describe, expect, it } from 'vitest';
import { generateToken, hashToken, hmacBase64, readSessionCookie, signSessionCookie, verifyTallySignature } from '@/lib/zos/crypto';
import { demoHook, parseModelOutput, sanitizeHook } from '@/lib/zos/hooks';
import { scrubPii } from '@/lib/zos/pii';
import { buildProgress, validateStepToggle } from '@/lib/zos/steps';
import { startOfParisDay } from '@/lib/zos/time';

describe('Signature Tally (HMAC-SHA256 base64, comparaison à temps constant)', () => {
  const raw = '{"a":1}';
  it('accepte la bonne signature', () => expect(verifyTallySignature(raw, hmacBase64('s', raw), 's')).toBe(true));
  it('refuse signature absente, fausse, ou corps modifié', () => {
    expect(verifyTallySignature(raw, null, 's')).toBe(false);
    expect(verifyTallySignature(raw, 'AAAA', 's')).toBe(false);
    expect(verifyTallySignature('{"a":2}', hmacBase64('s', raw), 's')).toBe(false);
    expect(verifyTallySignature(raw, hmacBase64('s', raw), '')).toBe(false);
  });
});

describe('Jetons et cookie de session', () => {
  it('jeton 256 bits opaque, hash SHA-256 seulement', () => {
    const t = generateToken();
    expect(t).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(t, 'base64url')).toHaveLength(32);
    expect(hashToken(t)).toMatch(/^[a-f0-9]{64}$/);
    expect(hashToken(t)).not.toContain(t);
  });
  it('cookie signé : falsification rejetée', () => {
    const t = generateToken();
    const c = signSessionCookie(t, 'k'.repeat(32));
    expect(readSessionCookie(c, 'k'.repeat(32))).toBe(t);
    expect(readSessionCookie(c, 'z'.repeat(32))).toBeNull();
    expect(readSessionCookie(`${generateToken()}.${c.split('.')[1]}`, 'k'.repeat(32))).toBeNull();
    expect(readSessionCookie(undefined, 'k'.repeat(32))).toBeNull();
  });
});

describe('Étapes', () => {
  it('1–3 verrouillées et faites, 4–10 modifiables', () => {
    expect(validateStepToggle(2)).toBe('locked_step');
    expect(validateStepToggle(11)).toBe('unknown_step');
    expect(validateStepToggle(4)).toBeNull();
    const p = buildProgress(new Map([[5, new Date()]]), new Date());
    expect(p.doneCount).toBe(4);
    expect(p.steps.filter((s) => s.locked).every((s) => s.done)).toBe(true);
  });
});

describe('Retrait des données personnelles', () => {
  it('retire e-mails et téléphones FR / internationaux', () => {
    const r = scrubPii('Écrivez à camille@maboutique.fr ou au 06 12 34 56 78, +33 1 23 45 67 89, +44 20 7946 0958. Bougies 40 h, 2026.');
    expect(r.text).not.toMatch(/camille@|06 12|\+33|\+44/);
    expect(r.redactions).toBe(4);
    expect(r.text).toContain('Bougies 40 h, 2026');
  });
});

describe('Générateur : sortie modèle et mode démo', () => {
  it('parse le JSON du modèle et filtre les mots interdits', () => {
    const r = parseModelOutput('Voici : {"accroche":"Un cadeau pour vous","chapeau":"Texte."}');
    expect(r?.accroche).toBe('Un pour vous');
    expect(parseModelOutput('pas de json')).toBeNull();
  });
  it('accroche limitée à 125 caractères', () => {
    expect(sanitizeHook({ accroche: 'mot '.repeat(60), chapeau: 'x' }).accroche.length).toBeLessThanOrEqual(125);
  });
  it('mode démo déterministe', () => {
    expect(demoHook('Bougies parfumées. Cire de colza.', 'direct')).toEqual(demoHook('Bougies parfumées. Cire de colza.', 'direct'));
    expect(demoHook('maboutique.fr', 'emotion').accroche).toContain('maboutique.fr');
  });
});

describe('Jour de Paris', () => {
  it('minuit heure de Paris (hiver UTC+1, été UTC+2)', () => {
    expect(startOfParisDay(new Date('2026-12-14T10:00:00Z')).toISOString()).toBe('2026-12-13T23:00:00.000Z');
    expect(startOfParisDay(new Date('2026-07-01T23:30:00Z')).toISOString()).toBe('2026-07-01T22:00:00.000Z');
  });
});
