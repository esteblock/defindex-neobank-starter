# DeFindex savings starter

A neobank-style savings screen on any [DeFindex](https://docs.defindex.io) vault, ready to fork.
Point it at a vault and a user and it shows what a saver expects (the rate, a live balance,
what it earned, a daily balance chart with deposits and withdrawals, and a projection),
then explains how the page is built and lays out everything the DeFindex API returns about
that vault and that user, for a product or data team to evaluate. It needs two things: a
vault address and a DeFindex API key.

## Quickstart

1. Clone and install (Node 22.18 or newer, pnpm 10):
   ```bash
   git clone <this repo> savings && cd savings && pnpm install
   ```
2. Set the two settings in `.env.local` (copy `.env.example`):
   ```bash
   DEFINDEX_API_KEY=your-key
   NEXT_PUBLIC_VAULT_ADDRESS=C...   # optional: without it the app asks for a vault
   ```
3. Run it and open http://localhost:3000:
   ```bash
   pnpm dev
   ```

Any view can be shared by link: `/?vault=C...&user=G...`. `user` also takes a `C...`
smart-wallet address. Add `&dev=1` to turn on dev mode, where hovering a number shows the
API field and formula behind it.

## Deploy on Vercel

1. Import the repo in Vercel (the framework preset is Next.js; `vercel.json` pins it).
2. Add `DEFINDEX_API_KEY` as an environment variable. Optionally add
   `NEXT_PUBLIC_VAULT_ADDRESS`, `NEXT_PUBLIC_APP_NAME` and `NEXT_PUBLIC_ACCENT_COLOR`.
3. Deploy. `NEXT_PUBLIC_*` values are built into the page, so redeploy after changing them.

Whoever deploys it brings their own API key: every visitor's reads are made with it, so
its rate limit and quota are the deployment's. Vault-level answers are cached on the
server for a minute to keep that low.

## Settings

| Variable | Needed | What it does |
|---|---|---|
| `DEFINDEX_API_KEY` | Yes | DeFindex API key. Server only. Get one at https://docs.defindex.io |
| `NEXT_PUBLIC_VAULT_ADDRESS` | No | Vault opened when the URL has no `?vault=`. Without it, the start screen asks for one. |
| `NEXT_PUBLIC_APP_NAME` | No | Name in the header and tab. Default `Savings`. |
| `NEXT_PUBLIC_ACCENT_COLOR` | No | `#RRGGBB` for buttons and the selected bar. Default `#0B5D57`. |

There is nothing else to configure: no database, no cron. The app reads Stellar mainnet.

## What the page shows

1. **The savings screen.** "Earning X%" (the 7-day APY from the share price, net of fees), the balance ticking live with every decimal,
   what it earned in the chosen period, a bar per day (tap one for that day's balance,
   earnings and deposits or withdrawals), tabs 1W, 1M, 1Y, All and Future, and a
   projection you can edit (one-time or monthly amount, 1 to 10 years) at that same 7-day APY.
2. **How this is built.** Each API call the page makes and what it feeds.
3. **The data behind it.** One block per endpoint, each with the exact call, the raw JSON,
   a curl line and, where it is cheap, a CSV.

## Endpoint map

All calls go through the app's server route `/api/defindex/...`, which adds the key and
`network=mainnet`.

| Call | Feeds |
|---|---|
| `GET /vault/{vault}/history?period=all&interval=daily` | The "Earning X%, 7-day APY" headline (`metrics.period7d.apy`), the live tick, the projection; share price history, 30-day APY, TVL and flows |
| `GET /vault/{vault}/apy` | The headline only for a vault younger than 7 days (labeled "APY"), and the comparison in the APY block |
| `GET /vault/{vault}/balance?from={user}` | The balance (from chain) and the user's shares |
| `GET /account/{user}/vault/{vault}?interval=daily&includeEvents=true` | Daily bars, earnings per period, the tapped day, deposits and withdrawals, performance |
| `GET /account/{user}/vault/{vault}/events?limit&offset&eventType` | Recent activity and the paginated event list |
| `GET /vault/{vault}` | Name, asset (which sets the currency), strategies, allocation, fees, roles |
| `GET /vault/{vault}/fees/history?period=90d&interval=daily` | Fees locked, paid out and accrued |
| `GET /vault/{vault}/fees/status` | Fees locked and gains pending per strategy |
| `GET /vault/{vault}/risk` | Role holders, upgradability, strategy pools |
| `GET /vault/{vault}/active-users?period=90d&interval=daily` | Holders per day, new and churned |
| `GET /vault/{vault}/depositors?limit&sortBy&sortOrder&minBalance` | Depositor count, status split, concentration, balance distribution |

Plus Stellar Horizon `GET /accounts/{user}` from the browser, for the asset still in the
user's wallet (the DeFindex API has no wallet balance endpoint).

## Security

- The API key lives only on the server. The browser calls `/api/defindex/...`.
- The proxy allows GET only, on the endpoints above only, with their known parameters
  only. Addresses are checked (Stellar StrKey with checksum) before the key is used.
  Deposit, withdraw and submit routes are refused, so nobody can build or send
  transactions through a deployment.
- `network=mainnet` is set by the server on every call.
- The depositors endpoint returns every holder's address; the proxy removes them and the
  page shows aggregates only.
- Connecting a wallet only reads its address. Nothing is ever signed.

## Develop

| Command | What it does |
|---|---|
| `pnpm dev` | Dev server on http://localhost:3000 |
| `pnpm test` | Unit tests (URL parsing, address checks, proxy allowlist, aggregation, projection) |
| `pnpm typecheck` | Route types and TypeScript |
| `pnpm lint` | ESLint |
| `pnpm build` | Production build |

Code map and conventions: `CLAUDE.md`, then `docs/modules/README.md`.
