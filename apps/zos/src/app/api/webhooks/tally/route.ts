import { json } from '@/server/http';
import { getService } from '@/server/container';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const raw = await req.text();
  if (raw.length > 256 * 1024) return json({ error: 'payload_too_large' }, 413);
  const service = await getService();
  const r = await service.handleTallyWebhook(raw, req.headers.get('tally-signature'));
  return json(r.body, r.status);
}
