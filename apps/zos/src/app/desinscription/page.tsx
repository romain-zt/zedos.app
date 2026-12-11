'use client';

import { Button, Surface } from '@zedtech/zedkit-ui';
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
    <Surface variant="solid" elevation={1} radius="xl" padding="card" className="flex flex-col gap-4">
      <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold">Vos e-mails et vos données</h1>
      {done ? (
        <p role="status">{done}</p>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button type="button" variant="secondary" onClick={() => act('unsubscribe')} disabled={!token}>Ne plus recevoir d’e-mails</Button>
          <Button type="button" variant="destructive" onClick={() => act('delete')} disabled={!token}>Supprimer mon compte et mes données</Button>
        </div>
      )}
    </Surface>
  );
}
