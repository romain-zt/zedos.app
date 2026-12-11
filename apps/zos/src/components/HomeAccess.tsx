'use client';

import { ArrowRight, LayoutDashboard } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { RequestLink } from './RequestLink';
import { Disclosure } from './ui/controls';

export function HomeAccess({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  if (signedIn) {
    return (
      <div className="border-t border-[var(--zt-trait)] pt-4">
        <Link href="/tableau-de-bord" className="inline-flex min-h-[44px] items-center gap-2 text-[14px] font-medium text-[var(--zt-velours)] no-underline">
          <LayoutDashboard aria-hidden size={17} strokeWidth={1.75} />
          Retour à mon tableau de bord
          <ArrowRight aria-hidden size={16} strokeWidth={1.75} />
        </Link>
      </div>
    );
  }
  return (
    <div className="border-t border-[var(--zt-trait)] pt-2">
      <Disclosure open={open} onToggle={() => setOpen((v) => !v)} controls="home-access">
        Vous avez répondu à l’étude ? Retrouver mon tableau de bord
      </Disclosure>
      {open ? (
        <div id="home-access" className="pt-3">
          <RequestLink />
        </div>
      ) : null}
    </div>
  );
}
