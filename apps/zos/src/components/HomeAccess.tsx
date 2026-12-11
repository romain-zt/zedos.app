'use client';

import Link from 'next/link';
import { useState } from 'react';
import { RequestLink } from './RequestLink';
import { Disclosure } from './ui/controls';

export function HomeAccess({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  if (signedIn) {
    return (
      <div className="border-t border-[var(--zt-trait)] pt-4">
        <Link href="/tableau-de-bord" className="text-[14px] font-medium text-[var(--zt-velours)] no-underline">Retour à mon tableau de bord →</Link>
      </div>
    );
  }
  return (
    <div className="border-t border-[var(--zt-trait)] pt-2">
      <Disclosure open={open} onToggle={() => setOpen((v) => !v)} controls="home-access">
        Déjà fait l’étude ? Accéder à mon tableau de bord
      </Disclosure>
      {open ? (
        <div id="home-access" className="pt-3">
          <RequestLink />
        </div>
      ) : null}
    </div>
  );
}
