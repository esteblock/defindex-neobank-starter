# DeFindex savings starter

@AGENTS.md

## Entry summary

A one-page, neobank-style savings app on any DeFindex vault, meant to be forked. The vault
and the user come from the URL (`/?vault=C...&user=G...`). Top: the end-user savings screen
(APY, live balance, earnings, daily bars with deposits and withdrawals, 1W/1M/1Y/All/Future).
Then "How this is built" (each API call and what it feeds). Then a data section: one block per
endpoint with the exact call, raw JSON, a curl line and CSV. It needs `DEFINDEX_API_KEY` and,
optionally, `NEXT_PUBLIC_VAULT_ADDRESS`. Read-only: it never builds or signs transactions.

## Stack

Next.js 16 (App Router, Turbopack, `cacheComponents`, React Compiler), React 19, TypeScript 5,
Tailwind 4, TanStack Query 5, Recharts 3, `@creit-tech/stellar-wallets-kit` 2.8 from JSR (only
to read a wallet's address), Vitest. pnpm, Node 22.18 or newer. Vercel.

Next 16 differs from older versions: read `node_modules/next/dist/docs/` before changing routing,
caching or route handlers (see `AGENTS.md`).

## Layout

```
src/app/page.tsx              the only page: <Suspense><App/></Suspense>
src/app/api/defindex/[...path] read-only proxy to the DeFindex API (adds the key)
src/app/api/config            { apiKeyConfigured } for the "no API key" banner
src/config/                   brand.ts (public env: name, accent, default vault) · server.ts (key)
src/lib/strkey.ts             StrKey (G/C) validation without the Stellar SDK
src/lib/url-state.ts          ?vault= and ?user= parsing, errors, and writing them back
src/lib/aggregate.ts          daily points → days → 1W/1M/1Y/All buckets; the projection
src/lib/defindex/             allowlist.ts (what the proxy lets through) · upstream.ts · shared-cache.ts
                              endpoints.ts (catalogue for "How this is built") · types.ts
src/lib/                      amount, queries, live-balance, use-view, wallet-kit, dev-mode, csv
src/components/               App, StartScreen, AddressForms, WalletSheet, HowItsBuilt
src/components/savings/       SavingsCard, BalanceBars, Future (projection + simulation sheet), Figures
src/components/showcase/      DataBlock and the vault and user blocks
test/                         Vitest unit tests
docs/modules/                 module docs, start at README.md
```

## Run

| Command | What it does |
|---|---|
| `pnpm install` | Install deps. The wallet kit uses a `jsr:` spec, which pnpm 10 resolves natively. |
| `pnpm dev` | Dev server on `http://localhost:3000`. |
| `pnpm test` | Vitest: StrKey, URL state, proxy allowlist, aggregation, projection, headline APY, amounts, CSV. |
| `pnpm typecheck` | `next typegen` then `tsc --noEmit`. |
| `pnpm lint` | ESLint (Next core web vitals, react-hooks v7). |
| `pnpm build` | Production build. |

Env vars: `.env.example`. Server only: `DEFINDEX_API_KEY`. Public, inlined at build:
`NEXT_PUBLIC_VAULT_ADDRESS`, `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_ACCENT_COLOR`.

## Gotchas

- **The API key never reaches the browser.** Every DeFindex call goes through the proxy route,
  which uses `src/lib/defindex/upstream.ts`. Do not import `upstream.ts` or `config/server.ts`
  from a client component (`server-only` fails the build).
- **The proxy is an allowlist** (`decideProxy` in `src/lib/defindex/allowlist.ts`): GET only,
  listed routes only, listed query parameters only with checked values, StrKey-checked addresses,
  `network=mainnet` forced. A new block that needs a new endpoint or parameter means adding it
  there, to `endpoints.ts`, and to `test/allowlist.test.ts`.
- **No address in the repo.** No vault, user or client address in code, docs or tests. Tests
  build their addresses with `encodeStrKey` (`test/addresses.ts`). The only default vault is the
  deployer's `NEXT_PUBLIC_VAULT_ADDRESS`.
- **The URL is the state.** Read vault and user with `useView()`; change them with `setView()`,
  which pushes history so links are shareable. A bad `?vault=` shows an error, it is never
  replaced by the default.
- **The asset comes from the vault.** `useAsset(vault)` builds the money format from
  `GET /vault/{vault}` (`assets[0].symbol`): "$" for USD stablecoins, "€" for EUR ones, the
  symbol after the number for anything else. 7 decimals.
- **The headline APY is the 7-day APY.** `metrics.period7d.apy` from `/history` (unclamped, same
  window on every vault), labeled "7-day APY". `/apy` (window and display band set per vault) is
  only the fallback for vaults younger than 7 days, labeled "APY". The live tick and the
  projection use the same number: always go through `useHeadlineApy`, never `useVaultApy`, for
  anything on the savings screen.
- **Account data: daily points, grouped here.** The page fetches every daily point once
  (`includeEvents=true`) and groups weeks and months in `src/lib/aggregate.ts`, so each bucket
  shows the balance at its close. Dates sent to the API must be full ISO.
- **Amounts are stroop strings.** Use `src/lib/amount.ts` (bigint), never float math on amounts;
  charts use `toNumber`.
- **One API key serves every visitor.** Vault-level reads are cached 60 s on the server
  (`shared-cache.ts`), per-user reads 15 s per instance. Data blocks below the first screen load
  when they scroll into view (`use-in-view.ts`).
- **Depositors: aggregates only.** The proxy blanks `walletAddress` (`redactDepositors`); the page
  never lists other people's addresses.
- **`NEXT_PUBLIC_*` is inlined only when read literally** (`process.env.NEXT_PUBLIC_X`).
- **The wallet kit 2.8 MetaMask module imports `@creit.tech/stellar-wallets-kit`** (the old npm
  name). `next.config.ts` aliases it to the JSR package's types. Keep the alias when upgrading.
- **`?dev=1` turns on dev mode:** hover a number to see its endpoint and formula. A new number
  on the savings screen should carry a `DevHint`.
