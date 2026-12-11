import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { readSessionCookie, signSessionCookie } from '@/lib/zos/crypto';
import { loadConfig } from './config';
import { getService } from './container';
import type { Account } from './repository';
import type { ZosService } from './service';

export const SESSION_COOKIE = 'zos_session';

export async function sessionTokenFromCookies(): Promise<string | null> {
  const jar = await cookies();
  return readSessionCookie(jar.get(SESSION_COOKIE)?.value, loadConfig().ZOS_SESSION_SECRET);
}

export async function currentAccount(): Promise<{ service: ZosService; account: Account | null; token: string | null }> {
  const service = await getService();
  const token = await sessionTokenFromCookies();
  return { service, account: await service.authenticate(token), token };
}

export function setSessionCookie(res: NextResponse, token: string, expiresAt: Date) {
  const cfg = loadConfig();
  res.cookies.set(SESSION_COOKIE, signSessionCookie(token, cfg.ZOS_SESSION_SECRET), {
    httpOnly: true,
    sameSite: 'lax',
    secure: cfg.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  });
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
}

export const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'cache-control': 'no-store' } });
export const unauthorized = () => json({ error: 'unauthorized' }, 401);

/** Rejette les POST cross-site (défense CSRF en plus de SameSite=Lax). */
export function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(req.url).host || new URL(origin).origin === new URL(loadConfig().APP_URL).origin;
  } catch {
    return false;
  }
}

export function clientIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown';
}

/** Limiteur best-effort en mémoire (par instance) pour la demande de lien ; le vrai plafond est compté en base. */
const hits = new Map<string, number[]>();
export function throttled(key: string, max = 5, windowMs = 10 * 60 * 1000): boolean {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(key, list);
  return list.length > max;
}
