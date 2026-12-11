'use client';

import { Button, Surface } from '@zedtech/zedkit-ui';
import { MailX, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';

export default function UnsubscribePage() {
  const [token, setToken] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToken(new URLSearchParams(window.location.search).get('t'));
  }, []);

  async function act(action: 'unsubscribe' | 'delete') {
    const res = await fetch('/api/email/unsubscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, action }) }).catch(() => null);
    setDone(res?.ok ? (action === 'delete' ? 'Votre compte et vos données sont supprimés.' : 'C’est fait : vous ne recevrez plus d’e-mails de notre part.') : 'Ce lien n’est plus valide.');
  }

  return (
    <div className="flex min-h-[62dvh] items-center">
      <Surface variant="solid" elevation={1} radius="2xl" className="flex w-full flex-col gap-6 border-[var(--zt-trait)] bg-white px-6 py-8">
        <div className="flex flex-col gap-3">
          <p className="zt-label">Vos e-mails et vos données</p>
          <h1 className="zt-display text-[26px] leading-[1.1]">Vous gardez la main</h1>
        </div>
        {done ? (
          <p role="status" className="text-[15px] text-[var(--zt-encre)]">{done}</p>
        ) : (
          <div className="flex flex-col gap-3">
            <Button type="button" onClick={() => act('unsubscribe')} disabled={!token} className="zt-cta zt-press"><MailX aria-hidden size={17} strokeWidth={1.75} />Ne plus recevoir d’e-mails</Button>
            <Button type="button" variant="ghost" onClick={() => act('delete')} disabled={!token} className="min-h-[48px] text-[15px] text-[var(--zt-rouge)]">
              <Trash2 aria-hidden size={17} strokeWidth={1.75} className="mr-2" />
              Supprimer mon compte et mes données
            </Button>
          </div>
        )}
      </Surface>
    </div>
  );
}
