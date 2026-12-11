import { clearSessionCookie, currentAccount, isSameOrigin, json, unauthorized } from '@/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function DELETE(req: Request) {
  if (!isSameOrigin(req)) return json({ error: 'forbidden' }, 403);
  const { service, account } = await currentAccount();
  if (!account) return unauthorized();
  await service.deleteAccount(account);
  const res = json({ ok: true, deleted: true });
  clearSessionCookie(res);
  return res;
}
