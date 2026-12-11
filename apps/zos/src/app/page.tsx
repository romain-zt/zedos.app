import { HookTool } from '@/components/HookTool';
import { HomeAccess } from '@/components/HomeAccess';
import { currentAccount } from '@/server/http';

export const dynamic = 'force-dynamic';

/** Pas de landing : on arrive directement dans l'outil. */
export default async function Home() {
  const { service, account } = await currentAccount();
  const quota = account ? (await service.dashboard(account)).quota : undefined;
  return (
    <div className="flex flex-col gap-10">
      <HookTool signedIn={Boolean(account)} initialQuota={quota} title="Votre prochaine accroche de pub" />
      <HomeAccess signedIn={Boolean(account)} />
    </div>
  );
}
