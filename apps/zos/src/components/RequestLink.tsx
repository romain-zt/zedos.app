'use client';

import { Button, Input } from '@zedtech/zedkit-ui';
import { Send } from 'lucide-react';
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
    <form onSubmit={submit} className="flex flex-col gap-3">
      <label htmlFor={id} className="text-[14px] font-medium text-[var(--zt-encre)]">L’e-mail utilisé pour l’étude</label>
      <Input
        id={id}
        type="email"
        autoComplete="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="camille@maboutique.fr"
        className="h-12 rounded-[12px] border-[var(--zt-trait)] bg-white px-4 text-[16px]"
      />
      <Button type="submit" disabled={busy} className="zt-cta zt-press">
        <Send aria-hidden size={17} strokeWidth={1.75} />
        {busy ? 'Envoi…' : 'Recevoir un lien d’accès'}
      </Button>
      <p className="text-[12.5px] text-[var(--zt-gris)]">Lien valable 30 minutes, utilisable une seule fois.</p>
      {msg ? <p role="status" className="text-[14px] text-[var(--zt-encre)]">{msg}</p> : null}
    </form>
  );
}
