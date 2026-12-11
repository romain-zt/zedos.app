'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const CONTEXT: Record<string, string> = {
  '/tableau-de-bord': 'Tableau de bord',
  '/acces': 'Accès',
  '/desinscription': 'Vos données',
};

export function TopBar() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-10 border-b border-[var(--zt-trait)] bg-[rgb(252_252_251/0.86)] backdrop-blur-md">
      <div className="mx-auto flex h-14 w-full max-w-xl items-center justify-between px-5">
        <Link href="/" className="flex items-center gap-2.5 no-underline" aria-label="Zed Tech — outil d’accroches">
          <span className="zt-bulle" aria-hidden><i /></span>
          <span className="font-[family-name:var(--font-display)] text-[16px] font-semibold tracking-[-0.01em] text-[var(--zt-encre)]">Zed Tech</span>
        </Link>
        <span className="zt-label">{CONTEXT[path] ?? 'Outil d’accroches'}</span>
      </div>
    </header>
  );
}
