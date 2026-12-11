import Link from 'next/link';
import { HookTool } from '@/components/HookTool';
import { RequestLink } from '@/components/RequestLink';
import { currentAccount } from '@/server/http';

export const dynamic = 'force-dynamic';

/** Pas de landing : on arrive directement dans l'outil. */
export default async function Home() {
  const { service, account } = await currentAccount();
  const quota = account ? (await service.dashboard(account)).quota : undefined;
  return (
    <div className="flex flex-col gap-8">
      <HookTool signedIn={Boolean(account)} initialQuota={quota} />
      {account ? (
        <p className="text-sm"><Link href="/tableau-de-bord">Retour à mon tableau de bord →</Link></p>
      ) : (
        <details className="rounded-lg border p-4 text-sm">
          <summary className="cursor-pointer">Déjà fait l’étude ? Accéder à mon tableau de bord</summary>
          <div className="mt-3"><RequestLink /></div>
        </details>
      )}
    </div>
  );
}
