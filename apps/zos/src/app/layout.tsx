import type { Metadata, Viewport } from 'next';
import { Archivo, IBM_Plex_Mono, IBM_Plex_Sans } from 'next/font/google';
import type { ReactNode } from 'react';
import { TopBar } from '@/components/TopBar';
import { currentAccount } from '@/server/http';
import './globals.css';

const display = Archivo({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-zt-display', display: 'swap' });
const sans = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-zt-sans', display: 'swap' });
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '600'], variable: '--font-zt-mono', display: 'swap' });

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'ZOS — avant-première',
  description: 'Le labo produit de ZED TECH : vos accroches, votre score, vos prochaines étapes.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: '#FCFCFB', width: 'device-width', initialScale: 1 };

/** Aucun script d'analytics, aucun pixel : rien d'autre que l'app. */
export default async function RootLayout({ children }: { children: ReactNode }) {
  const { account } = await currentAccount();
  return (
    <html lang="fr" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body className="min-h-dvh">
        <TopBar signedIn={Boolean(account)} />
        <div className="mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-xl flex-col px-5 pb-10 pt-7">
          <main className="flex-1">{children}</main>
          <footer className="mt-14 flex items-center justify-between gap-4 border-t border-[var(--zt-trait)] pt-4 font-[family-name:var(--font-mono)] text-[11px] text-[var(--zt-gris)]">
            <span>Labo ZED TECH · 0 pixel, 0 traceur</span>
            <a href="https://www.zedtech.fr/fr/privacy" className="text-[var(--zt-gris)] underline-offset-2">Confidentialité</a>
          </footer>
        </div>
      </body>
    </html>
  );
}
