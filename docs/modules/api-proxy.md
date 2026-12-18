# API proxy and endpoint catalogue

The browser never calls `api.defindex.io`. It calls `/api/defindex/<api path>`, and the route
handler adds `Authorization: Bearer $DEFINDEX_API_KEY` on the server.

## Pieces

- `src/lib/defindex/allowlist.ts` (pure, tested in `test/allowlist.test.ts`): `decideProxy(method,
  segments, search)` returns either a refusal (status, code, message) or the exact upstream path
  and query. Rules:
  - GET only (405 `METHOD_NOT_ALLOWED` otherwise, with `Allow: GET`);
  - only the routes in `ROUTES` (404 `ROUTE_NOT_ALLOWED`): vault info, apy, history,
    fees/history, fees/status, risk, active-users, depositors, balance, account, account events;
  - vault and user in the path pass the StrKey checksum (400 `INVALID_VAULT` / `INVALID_USER`);
  - each route lists its query parameters and a check for each value; anything else is 400
    (`PARAM_NOT_ALLOWED`, `INVALID_PARAM`, `PARAM_REPEATED`, `PARAM_REQUIRED`);
  - `network` from the caller is dropped and `network=mainnet` is set.
  `redactDepositors(body)` blanks every `walletAddress` in a depositors answer.
- `src/app/api/defindex/[...path]/route.ts`: runs `decideProxy`, calls `getUpstream`, redacts
  depositors, passes the upstream status, `Retry-After`, `X-Upstream-Latency` and
  `X-Upstream-Cache`. Every method is exported so a POST gets the same JSON 405.
- `src/lib/defindex/upstream.ts` (server only): `getUpstream(path, query, shared)`. Shared
  (vault-level) reads go through `sharedGet` in `shared-cache.ts`, a `use cache: remote` function
  kept 60 s (errors 1 s). Per-user reads use a per-instance Map for 15 s. Both paths retry a 429
  twice, waiting what `Retry-After` asks (capped at 3 s), and the browser retries again after
  `Retry-After` if one still gets through. Throws `ApiKeyMissingError` without a key,
  which the route turns into `503 API_KEY_NOT_CONFIGURED`.
- `src/lib/defindex/endpoints.ts`: every call the page makes, its parameters and what it feeds,
  in plain words. Rendered by "How this is built".
- `src/app/api/config/route.ts`: `{ apiKeyConfigured }`, a boolean, never the key.
- `src/lib/client-api.ts`: `dfGet`, `appFetch`, `ApiError` (carries `Retry-After`).

## Adding an endpoint

Add the route and its parameters to `ROUTES` in `allowlist.ts`, a line to `endpoints.ts`, a case
to `test/allowlist.test.ts`, a hook to `queries.ts` and a type to `types.ts`.

## API behaviour the page relies on (mainnet, 2026-12)

- Without a key every route answers `401 MISSING_CREDENTIAL`. The rate limit is a token bucket
  per account.
- `/vault/{v}/apy` is a percent net of fees, held within a band on some vaults. The 7 and 30
  day APYs in `/history` metrics are not clamped.
- `/history`: share price (PPS) is recorded at deposits and withdrawals and carried forward.
  `ppsChange` is a percent.
- `/account/{u}/vault/{v}`: 404 "has no transactions in vault" for a user without a position
  (the page shows "No deposits in this vault yet"). The page asks for daily points only and
  groups weeks and months itself; dates must be full ISO. With `includeEvents=true` each point
  carries its events; the page reads amounts as strings either way.
- `/events`: newest first, `limit` 1 to 200, `ledger` is a string.
- `/depositors`: `limit` at most 100. With `minBalance=X`, holders below X count as inactive;
  the page reads the distribution from that, one `limit=1` call per threshold.
- `/fees/history` defaults to two years of daily points; the page asks for `period=90d`.
- A contract that is not a vault answers 400 on `/vault/{v}`; the page says "not a DeFindex
  vault".
