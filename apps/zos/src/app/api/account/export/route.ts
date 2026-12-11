import { NextResponse } from 'next/server';
import { currentAccount, unauthorized } from '@/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const { service, account } = await currentAccount();
  if (!account) return unauthorized();
  const data = await service.exportAccount(account);
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': 'attachment; filename="mes-donnees-zedos.json"',
      'cache-control': 'no-store',
    },
  });
}
