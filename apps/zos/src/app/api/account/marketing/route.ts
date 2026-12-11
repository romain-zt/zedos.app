import { currentAccount, isSameOrigin, json, unauthorized } from '@/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(req: Request) {
  if (!isSameOrigin(req)) return json({ error: 'forbidden' }, 403);
  const { service, account } = await currentAccount();
  if (!account) return unauthorized();
  const body = (await req.json().catch(() => null)) as { optIn?: unknown } | null;
  if (typeof body?.optIn !== 'boolean') return json({ error: 'invalid_body' }, 400);
  await service.setMarketing(account, body.optIn);
  return json({ ok: true, marketingOptIn: body.optIn });
}
