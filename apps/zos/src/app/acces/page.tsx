'use client';

import { Button, Surface } from '@zedtech/zedkit-ui';
import { ArrowRight, KeyRound } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { RequestLink } from '@/components/RequestLink';
import { readTokenFromHash } from '@/lib/zos/access-hash';

/**
 * Le jeton est lu dans le fragment (#token=…), jamais envoyé par un GET :
 * un antivirus qui « visite » le lien ne peut pas le consommer. Seul le clic explicite (POST) l'utilise.
 *
 * React Strict Mode (next dev) exécute l'effet deux fois : le jeton est d'abord mis à l'abri dans une ref,
 * puis seulement le fragment est effacé. Au second passage, on relit la ref au lieu du fragment déjà vidé.
 */
export default function AccessPage() {
  const router = useRouter();
  const tokenRef = useRef<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<'idle' | 'busy' | 'error'>('idle');

  useEffect(() => {
    if (tokenRef.current === null) tokenRef.current = readTokenFromHash(window.location.hash);
    // Lecture du fragment au montage (API navigateur, indisponible au rendu serveur).
    setToken(tokenRef.current);
    setReady(true);
    if (tokenRef.current && window.location.hash) window.history.replaceState(null, '', window.location.pathname);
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

  const hasLink = Boolean(token) && state !== 'error';

  return (
    <div className="flex min-h-[62dvh] items-center">
      <Surface variant="solid" elevation={1} radius="2xl" className="flex w-full flex-col gap-6 border-[var(--zt-trait)] bg-white px-6 py-8">
        <div className="flex flex-col gap-3">
          <p className="zt-label flex items-center gap-1.5">
            <KeyRound aria-hidden size={14} strokeWidth={1.75} />
            {hasLink ? 'Lien d’accès' : 'Nouveau lien'}
          </p>
          <h1 className="zt-display text-[28px] leading-[1.08]">Votre tableau de bord vous attend.</h1>
          {!ready ? (
            <p className="text-[15px] text-[var(--zt-gris)]">Lecture du lien…</p>
          ) : hasLink ? (
            <p className="text-[15px] leading-relaxed text-[var(--zt-encre-douce)]">Votre score, vos 3 points et votre premier test de 30 secondes sont déjà dedans.</p>
          ) : (
            <p className="text-[15px] leading-relaxed text-[var(--zt-encre-douce)]">
              {state === 'error' ? 'Ce lien a déjà servi ou a expiré.' : 'Aucun lien d’accès détecté.'} Recevez-en un nouveau : il arrive en moins d’une minute.
            </p>
          )}
        </div>
        {ready && hasLink ? (
          <div className="flex flex-col gap-3">
            <Button type="button" onClick={open} disabled={state === 'busy'} className="zt-cta zt-press">
              {state === 'busy' ? 'Ouverture…' : 'Ouvrir mon tableau de bord'}
              {state === 'busy' ? null : <ArrowRight aria-hidden size={18} strokeWidth={1.75} />}
            </Button>
            <p className="text-center text-[12.5px] text-[var(--zt-gris)]">Ce lien ne sert qu’une fois. Il vous garde connecté 30 jours sur ce téléphone.</p>
          </div>
        ) : null}
        {ready && !hasLink ? <RequestLink /> : null}
      </Surface>
    </div>
  );
}
