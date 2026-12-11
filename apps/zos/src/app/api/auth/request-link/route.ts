import { getService } from '@/server/container';
import { clientIp, isSameOrigin, json, throttled } from '@/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const GENERIC = { ok: true, message: 'Si cette adresse a répondu à l’étude, un lien d’accès vient de lui être envoyé (valable 30 minutes).' };

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return json({ error: 'forbidden' }, 403);
  const body = (await req.json().catch(() => null)) as { email?: unknown } | null;
  if (throttled(`link:${clientIp(req)}`)) return json(GENERIC);
  const service = await getService();
  try {
    await service.requestLink(body?.email);
  } catch (e) {
    console.error('[zos:request-link] send failed', e instanceof Error ? e.message : 'unknown');
  }
  return json(GENERIC);
}
