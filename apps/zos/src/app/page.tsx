import { HookTool } from '@/components/HookTool';
import { HomeAccess } from '@/components/HomeAccess';
import { HookExample } from '@/components/HookExample';
import { currentAccount } from '@/server/http';

export const dynamic = 'force-dynamic';

/** Pas de landing : on arrive directement dans l'outil, avec un exemple lisible sans rien taper. */
export default async function Home() {
  const { service, account } = await currentAccount();
  const quota = account ? (await service.dashboard(account)).quota : undefined;
  return (
    <div className="flex flex-col gap-10">
      <HookTool
        signedIn={Boolean(account)}
        initialQuota={quota}
        title="Les 125 premiers caractères de votre pub."
        subtitle="C’est ce qui se lit avant « Voir plus » sur Meta. Collez votre texte ou décrivez votre produit : on vous propose une accroche, à relire et à copier."
        intro={<HookExample />}
      />
      <HomeAccess signedIn={Boolean(account)} />
    </div>
  );
}
