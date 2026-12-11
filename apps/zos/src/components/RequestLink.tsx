'use client';

import { Button, Input } from '@zedtech/zedkit-ui';
import { useId, useState } from 'react';

export function RequestLink() {
  const id = useId();
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/auth/request-link', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email }) });
      const data = (await res.json()) as { message?: string };
      setMsg(data.message ?? 'Demande envoyée.');
    } catch {
      setMsg('Connexion impossible. Réessayez.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row sm:items-end">
      <div className="flex flex-1 flex-col gap-1">
        <label htmlFor={id} className="text-sm">L’e-mail utilisé pour l’étude</label>
        <Input id={id} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="camille@maboutique.fr" />
      </div>
      <Button type="submit" variant="secondary" disabled={busy}>Recevoir un lien d’accès</Button>
      {msg ? <p role="status" className="text-sm sm:basis-full">{msg}</p> : null}
    </form>
  );
}
