# ZOS v0 — avant-première (`apps/zos`)

Le produit, sans landing : `/` ouvre directement le générateur d'accroche et de chapeau.
`www.zedtech.fr` reste la vitrine (`/fr/etude-ecommerce` héberge le formulaire Tally, `/fr/privacy`).

## Démarrer

```sh
pnpm install
cp apps/zos/.env.example apps/zos/.env.local
pnpm --filter @repo/zos dev   # http://localhost:3100 (PGlite local, e-mails dans la console, mode démo IA)
```

Qualité : `pnpm --filter @repo/zos test | typecheck | lint | build` (Vitest unitaires + intégration + contrat, pas d'E2E).

## Parcours

1. Tally → `POST /api/webhooks/tally` (HMAC `Tally-Signature`, idempotent sur `submissionId`, score recalculé côté serveur).
2. E-mail (sans pixel) : rapport + lien `https://…/acces#token=…` (7 j, usage unique) + lien 1 clic désinscription / suppression.
3. `/acces` lit le fragment et ne consomme le jeton qu'au clic « Ouvrir mon tableau de bord » (POST) → cookie HttpOnly signé, 30 j glissants.
4. `/tableau-de-bord` : score par pilier (+ calcul expliqué), 10 étapes (1–3 faites et verrouillées), 3 constats, générateur (quota `X/10 aujourd'hui`), export JSON, suppression, opt-in marketing séparé.

## Architecture

- `src/lib/zos/` — domaine pur, sans I/O : questions, scoring, constats, étapes, parser Tally, crypto, PII, générateur (prompt + mode démo).
- `src/server/` — config (zod), Drizzle (`db/schema.ts`, migrations dans `drizzle/`), `ZosRepository` (interface) + implémentation Drizzle, mailer (`MAILER_PROVIDER`), client LLM OpenAI-compatible, `ZosService` (cas d'usage), helpers HTTP.
- `src/app/` — pages et routes fines qui délèguent à `ZosService`.

Base : Postgres/Neon via `DATABASE_URL` (`pnpm --filter @repo/zos db:migrate`), sinon PGlite (même dialecte, mêmes migrations) en local et en test.
Migrations : `pnpm --filter @repo/zos db:generate` après toute modification du schéma.
