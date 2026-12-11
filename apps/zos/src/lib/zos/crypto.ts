import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/** Jeton opaque 256 bits, encodé base64url (43 caractères). */
export function generateToken(): string {
  return randomBytes(32).toString('base64url');
}

/** Seul le hash SHA-256 est stocké en base. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export function hmacBase64(secret: string, payload: string | Buffer): string {
  return createHmac('sha256', secret).update(payload).digest('base64');
}

export function hmacBase64url(secret: string, payload: string): string {
  return createHmac('sha256', secret).update(payload).digest('base64url');
}

/** Comparaison à temps constant (longueurs différentes => faux, sans fuite de timing sur le contenu). */
export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  if (ba.length !== bb.length) {
    timingSafeEqual(ba, ba);
    return false;
  }
  return timingSafeEqual(ba, bb);
}

/** Vérifie l'en-tête `Tally-Signature` : base64(HMAC-SHA256(corps brut, secret de signature)). */
export function verifyTallySignature(rawBody: string, signature: string | null | undefined, secret: string): boolean {
  if (!signature || !secret) return false;
  return safeEqual(hmacBase64(secret, rawBody), signature.trim());
}

/** Format plausible d'un jeton (évite des requêtes en base pour des entrées absurdes). */
export function isWellFormedToken(token: unknown): token is string {
  return typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token);
}

/** Cookie de session signé : `<jeton>.<hmac>` ; le jeton est aussi hashé et vérifié en base. */
export function signSessionCookie(token: string, secret: string): string {
  return `${token}.${hmacBase64url(secret, token)}`;
}

export function readSessionCookie(value: string | undefined, secret: string): string | null {
  if (!value) return null;
  const i = value.lastIndexOf('.');
  if (i <= 0) return null;
  const token = value.slice(0, i);
  const sig = value.slice(i + 1);
  if (!isWellFormedToken(token)) return null;
  return safeEqual(hmacBase64url(secret, token), sig) ? token : null;
}
