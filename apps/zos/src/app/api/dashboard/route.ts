import { currentAccount, json, unauthorized } from '@/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const { service, account } = await currentAccount();
  if (!account) return unauthorized();
  return json(await service.dashboard(account));
}
