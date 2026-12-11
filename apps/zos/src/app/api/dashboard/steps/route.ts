import { currentAccount, isSameOrigin, json, unauthorized } from '@/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(req: Request) {
  if (!isSameOrigin(req)) return json({ error: 'forbidden' }, 403);
  const { service, account } = await currentAccount();
  if (!account) return unauthorized();
  const body = (await req.json().catch(() => null)) as { stepKey?: unknown; done?: unknown } | null;
  if (typeof body?.stepKey !== 'number' || typeof body.done !== 'boolean') return json({ error: 'invalid_body' }, 400);
  const r = await service.toggleStep(account, body.stepKey, body.done);
  if (!r.ok) return json({ error: r.error }, r.error === 'locked_step' ? 409 : 400);
  return json(await service.dashboard(account));
}
