'use client';

import { Button, Surface } from '@zedtech/zedkit-ui';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { RequestLink } from '@/components/RequestLink';

/**
 * Le jeton est lu dans le fragment (#token=…), jamais envoyé par un GET :
 * un antivirus qui « visite » le lien ne peut pas le consommer. Seul le clic explicite (POST) l'utilise.
 */
export default function AccessPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'busy' | 'error'>('idle');

  useEffect(() => {
    const t = new URLSearchParams(window.location.hash.slice(1)).get('token');
    // Lecture unique du fragment au montage (API navigateur, indisponible au rendu serveur).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToken(t);
    if (t) window.history.replaceState(null, '', window.location.pathname);
  }, []);

  async function open() {
    setState('busy');
    const res = await fetch('/api/auth/consume', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }) }).catch(() => null);
    if (res?.ok) {
      router.replace('/tableau-de-bord');
      router.refresh();
      return;
    }
    setState('error');
  }

  return (
    <Surface variant="solid" elevation={1} radius="xl" padding="card" className="flex flex-col gap-4">
      <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold">Votre tableau de bord</h1>
      {token && state !== 'error' ? (
        <>
          <p>Votre score et vos 3 priorités sont déjà dedans. Ce lien ne fonctionne qu’une fois.</p>
          <Button type="button" onClick={open} disabled={state === 'busy'}>Ouvrir mon tableau de bord</Button>
        </>
      ) : (
        <>
          <p>{state === 'error' ? 'Ce lien a déjà servi ou a expiré.' : 'Aucun lien d’accès détecté.'} Recevez-en un nouveau (valable 30 minutes) :</p>
          <RequestLink />
        </>
      )}
    </Surface>
  );
}
