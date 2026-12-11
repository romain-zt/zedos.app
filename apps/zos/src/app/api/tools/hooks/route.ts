import { clientIp, currentAccount, isSameOrigin, json } from '@/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return json({ error: 'forbidden' }, 403);
  const { service, account } = await currentAccount();
  const body = (await req.json().catch(() => null)) as { text?: unknown; style?: unknown } | null;
  const r = await service.generateHook({ text: body?.text, style: body?.style, account, ip: clientIp(req) });
  if (!r.ok) return json({ error: r.error, quota: r.quota }, r.status);
  return json({ result: r.result, quota: r.quota, redactions: r.redactions, signedIn: Boolean(account) });
}
