import { getService } from '@/server/container';
import { clearSessionCookie, isSameOrigin, json, sessionTokenFromCookies } from '@/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return json({ error: 'forbidden' }, 403);
  const service = await getService();
  await service.logout(await sessionTokenFromCookies());
  const res = json({ ok: true });
  clearSessionCookie(res);
  return res;
}
