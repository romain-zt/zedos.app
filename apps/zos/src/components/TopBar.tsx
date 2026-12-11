'use client';

import { LayoutDashboard, LogOut, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';

const ICON_BTN =
  'zt-press inline-flex h-11 w-11 items-center justify-center rounded-[12px] border border-[var(--zt-trait)] bg-white text-[var(--zt-encre)] no-underline hover:border-[var(--zt-velours)] hover:text-[var(--zt-velours)] active:bg-[var(--zt-etabli)]';
const ICON_CURRENT =
  'inline-flex h-11 w-11 items-center justify-center rounded-[12px] border border-[var(--zt-velours)] bg-[var(--zt-velours)] text-white';

function Action({ href, label, current, children }: { href: string; label: string; current: boolean; children: ReactNode }) {
  if (current) {
    return (
      <span className={ICON_CURRENT} role="img" aria-label={label} aria-current="page" title={label}>
        {children}
      </span>
    );
  }
  return (
    <Link href={href} className={ICON_BTN} aria-label={label} title={label}>
      {children}
    </Link>
  );
}

/** Barre du haut : logo à gauche, actions en icônes à droite (outil d’accroches, tableau de bord, déconnexion). */
export function TopBar({ signedIn }: { signedIn: boolean }) {
  const path = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/');
    router.refresh();
  }

  const onHome = path === '/';
  const onDashboard = path === '/tableau-de-bord';

  return (
    <header className="sticky top-0 z-10 border-b border-[var(--zt-trait)] bg-[rgb(252_252_251/0.86)] backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-xl items-center justify-between px-5">
        <Link href="/" className="flex items-center gap-2.5 no-underline" aria-label="Zed Tech — outil d’accroches">
          <span className="zt-bulle" aria-hidden><i /></span>
          <span className="font-[family-name:var(--font-display)] text-[16px] font-semibold tracking-[-0.01em] text-[var(--zt-encre)]">Zed Tech</span>
        </Link>
        <nav aria-label="Navigation principale" className="flex items-center gap-2">
          {!onHome ? (
            <Action href="/" label="Outil d’accroches" current={false}>
              <Sparkles aria-hidden size={19} strokeWidth={1.75} />
            </Action>
          ) : null}
          {onDashboard ? (
            <Action href="/tableau-de-bord" label="Tableau de bord" current>
              <LayoutDashboard aria-hidden size={19} strokeWidth={1.75} />
            </Action>
          ) : (
            <Action href={signedIn ? '/tableau-de-bord' : '/acces'} label="Mon tableau de bord" current={false}>
              <LayoutDashboard aria-hidden size={19} strokeWidth={1.75} />
            </Action>
          )}
          {signedIn ? (
            <button type="button" onClick={logout} className={ICON_BTN} aria-label="Me déconnecter" title="Me déconnecter">
              <LogOut aria-hidden size={19} strokeWidth={1.75} />
            </button>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
