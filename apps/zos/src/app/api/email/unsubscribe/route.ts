import { getService } from '@/server/container';
import { json } from '@/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * 1 clic depuis l'e-mail. Accepte le POST RFC 8058 (`List-Unsubscribe=One-Click`, jeton en query `t`)
 * et le POST JSON de la page /desinscription ({ token, action }).
 */
export async function POST(req: Request) {
  const url = new URL(req.url);
  let token: unknown = url.searchParams.get('t');
  let action: 'unsubscribe' | 'delete' = 'unsubscribe';
  if ((req.headers.get('content-type') ?? '').includes('application/json')) {
    const body = (await req.json().catch(() => null)) as { token?: unknown; action?: unknown } | null;
    token = body?.token ?? token;
    if (body?.action === 'delete') action = 'delete';
  }
  const service = await getService();
  const ok = await service.emailAction(token, action);
  return ok ? json({ ok: true, action }) : json({ error: 'invalid_or_expired' }, 400);
}
