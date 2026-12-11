import { getService } from '@/server/container';
import { isSameOrigin, json, setSessionCookie } from '@/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return json({ error: 'forbidden' }, 403);
  const body = (await req.json().catch(() => null)) as { token?: unknown } | null;
  const service = await getService();
  const session = await service.consumeMagicLink(body?.token);
  if (!session) return json({ error: 'invalid_or_expired' }, 400);
  const res = json({ ok: true, redirect: '/tableau-de-bord' });
  setSessionCookie(res, session.sessionToken, session.expiresAt);
  return res;
}
