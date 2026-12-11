import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'ZOS — avant-première',
  description: 'Le labo produit de ZED TECH : vos accroches, votre score, vos prochaines étapes.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: '#FCFCFB', width: 'device-width', initialScale: 1 };

/** Aucun script d'analytics, aucun pixel : rien d'autre que l'app. */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-dvh">
        <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-4 py-6 sm:px-6 sm:py-10">
          <header className="mb-6 flex items-center justify-between">
            <Link href="/" className="font-[family-name:var(--font-display)] text-lg font-bold tracking-tight text-[var(--color-velvet)] no-underline">
              ZOS <span className="font-mono text-xs font-normal text-[var(--color-grey)]">· avant-première</span>
            </Link>
            <Link href="/tableau-de-bord" className="text-sm">Mon tableau de bord</Link>
          </header>
          <main className="flex-1">{children}</main>
          <footer className="mt-12 border-t pt-4 text-xs text-[var(--color-grey)]">
            Un labo de ZED TECH, pas un produit fini. Aucun pixel publicitaire ni traceur.{' '}
            <a href="https://www.zedtech.fr/fr/privacy">Confidentialité</a>
          </footer>
        </div>
      </body>
    </html>
  );
}
