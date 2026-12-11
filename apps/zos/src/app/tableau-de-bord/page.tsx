import { redirect } from 'next/navigation';
import { Dashboard } from '@/components/Dashboard';
import { currentAccount } from '@/server/http';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const { service, account } = await currentAccount();
  if (!account) redirect('/acces');
  return <Dashboard initial={await service.dashboard(account)} />;
}
