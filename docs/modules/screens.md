# The page

One page (`src/app/page.tsx` → `src/components/App.tsx`). Data hooks are in
`src/lib/queries.ts`, one per endpoint, so a broken element points at one endpoint.

## URL state (`src/lib/url-state.ts`, `src/lib/use-view.ts`)

- `?vault=C...` and `?user=G...` (or a `C...` smart wallet) are the whole state. Both are
  trimmed, upper-cased and checked with `src/lib/strkey.ts` (base32, version byte, CRC16).
- Errors are specific: an account where a vault is expected, wrong first letter, wrong length
  ("this one has 50"), bad checksum, or the user being the vault itself.
- `NEXT_PUBLIC_VAULT_ADDRESS`, when set, is used only when the URL has no `vault`. A bad
  `?vault=` is shown as an error, never replaced by the default.
- `setView({ vault?, user? })` pushes a history entry (`withViewParams`), so the back button and
  shared links work. Changing the vault keeps the user, so one saver can be compared across vaults.

## Start screen (`StartScreen.tsx`, `AddressForms.tsx`)

No vault: a headline, a vault address field and "Open vault". Nothing is suggested or
prefilled. With a vault but no user, the savings card shows the vault name and APY, a "Whose
savings?" form (address or "Connect a wallet", which opens `WalletSheet.tsx`) and a sample
projection of 1,000 units over five years.

## Context bar (`App.tsx`)

Chips for the vault (name, short address, Change) and the user (Change, Clear, or Add). Each
opens a sheet (`ui/Sheet.tsx`) with the same forms.

## Savings card (`src/components/savings/`)

`SavingsCard.tsx`, top to bottom:

1. "Earning X.XX%" with "7-day APY" next to it and an info tip ("Annualized from the change in
   share price over the last 7 days, net of fees."). The number is `metrics.period7d.apy` from
   `GET /vault/{v}/history` (unclamped, always 7 days). Only when the vault is younger than 7 days
   (by `metrics.fullPeriod.days`, else the first daily point) or the metric is missing does it fall
   back to `GET /vault/{v}/apy`, labeled just "APY". `pickHeadlineApy` in `src/lib/headline-apy.ts`
   (tested in `test/headline-apy.test.ts`) decides; `useHeadlineApy` waits for `/history` so the
   headline never flips. The live tick and the Future projection use the same number.
2. The balance (`Figures.tsx` `BigBalance`: whole units large, cents smaller, the other five
   decimals small and muted). It starts at `GET /vault/{v}/balance?from={u}` and ticks at the
   headline APY (`src/lib/live-balance.ts`).
3. "Earned +X in the last 7 days" (or 30 days, 12 months, since the first deposit) with 7
   decimals: the sum of the daily `interestEarnedPeriod` in the range plus what the live tick
   adds since the last point. When a bar is tapped: that day's balance and "that day".
4. `BalanceBars.tsx`: one bar per bucket from `bucketize` (`src/lib/aggregate.ts`). A filled dot
   marks a deposit or incoming transfer, a ring marks a withdrawal or outgoing transfer. Tapping
   a bar selects it; pills show "Added $X", "Withdrew $X", "Received", "Sent". "Back to today"
   clears it.
5. Tabs 1W (7 days), 1M (30 days), 1Y (12 months), All (daily up to 45 days, weekly up to a
   year, then monthly), Future.
6. Future (`Future.tsx`): stacked bars of what was put in and what it earned, monthly compounding
   at the headline APY (`project`), named on screen ("at the 7-day APY of X%"). "Edit simulation" opens a sheet: one-time or monthly amount,
   start from the current balance or from zero, horizon 1, 3, 5 or 10 years.
7. Recent activity: the first page of `/events` (shared with the events block), three rows,
   "See all" jumps to the events block.

A user with no position (404 on the account) gets "No deposits in this vault yet".

## Aggregation (`src/lib/aggregate.ts`, tested in `test/aggregate.test.ts`)

`toDays(points, now)` turns the daily account points into one row per UTC day up to today,
carrying the last balance across gaps and reading flows from each point's `events`.
`bucketize(days, range, now)` groups them (sums for earned and flows, closing balance per
bucket), padding the days before the first deposit with empty bars. Amounts below 1000 stroops
count as zero.

## How this is built (`HowItsBuilt.tsx`)

A list from `src/lib/defindex/endpoints.ts`: method, path, parameters and what each call feeds,
plus the Horizon call for the wallet balance.

## The data behind it (`src/components/showcase/`)

`DataBlock.tsx` gives every block the exact call(s), a one-line explanation, "Raw JSON",
"Copy curl" (with a `$DEFINDEX_API_KEY` placeholder) and "Download CSV" where the data is a
table. Blocks below the first screen load when scrolled into view.

| Block | Endpoint |
|---|---|
| Position (shares, value, idle vs invested) | `/vault/{v}/balance`, `/account/{u}/vault/{v}`, Horizon |
| Performance | `/account/{u}/vault/{v}` `performance` |
| Daily balance and earnings | `/account/{u}/vault/{v}` `data[]` |
| Events (filter by type, 10 per page) | `/account/{u}/vault/{v}/events` |
| Vault (assets, strategies, allocation, fees, roles) | `/vault/{v}` |
| Risk and controls | `/vault/{v}/risk` |
| APY: "7-day APY (from share price)" next to "APY shown by the API", then 30-day and since inception | `/history` metrics and `/vault/{v}/apy` |
| Share price | `/vault/{v}/history` `vaultPPS` |
| TVL and flows | `/vault/{v}/history` |
| Fees | `/vault/{v}/fees/history`, `/fees/status` |
| Active users | `/vault/{v}/active-users` |
| Depositors (counts, status, concentration, distribution) | `/vault/{v}/depositors` |

## Dev mode (`src/lib/dev-mode.ts`, `ui/DevHint.tsx`)

`?dev=1` or the footer toggle. Hovering a number on the savings card shows the endpoint and
field or formula behind it.
