import { currentAccount, isSameOrigin, json, unauthorized } from '@/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** « C'est fait » / « Ça ne s'applique pas » sur un point du tableau de bord (status null = annuler). */
export async function PATCH(req: Request) {
  if (!isSameOrigin(req)) return json({ error: 'forbidden' }, 403);
  const { service, account } = await currentAccount();
  if (!account) return unauthorized();
  const body = (await req.json().catch(() => null)) as { constatId?: unknown; status?: unknown } | null;
  const r = await service.setPointState(account, body?.constatId, body?.status === undefined ? undefined : body.status);
  if (!r.ok) return json({ error: r.error }, r.error === 'unknown_point' ? 404 : 400);
  return json(await service.dashboard(account));
}
