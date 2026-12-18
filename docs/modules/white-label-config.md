# Settings and theme

Four environment variables, all listed in `.env.example`:

| Variable | Where it is read | Effect |
|---|---|---|
| `DEFINDEX_API_KEY` | `src/config/server.ts` (server only) | Every proxied call. Without it the page shows "No API key". |
| `NEXT_PUBLIC_VAULT_ADDRESS` | `src/config/brand.ts` → `defaultVaultAddress` | Vault used when the URL has no `?vault=`. Ignored if it is not a valid contract address. |
| `NEXT_PUBLIC_APP_NAME` | `brand.name` | Header and tab title. Default `Savings`. |
| `NEXT_PUBLIC_ACCENT_COLOR` | `brand.accent` | `#RRGGBB`; buttons, the selected bar, links. Default `#0B5D57`. `brand.accentInk` picks white or dark text for it by luminance. |

`NEXT_PUBLIC_*` values are inlined at build time, and only when read literally
(`process.env.NEXT_PUBLIC_X`). Redeploy after changing them.

## Theme

`src/app/layout.tsx` writes the colour tokens as CSS variables (`--brand-*`) on `<html>`; only
`--brand-primary` comes from the accent, the rest is a fixed neutral set. `src/app/globals.css`
maps them to Tailwind colours (`bg-surface`, `text-ink`, `text-muted`, `border-line`,
`bg-primary`, `bg-primary-soft`, `text-positive`, `text-danger`).

Fonts: Familjen Grotesk (headings and big numbers), Inter Tight (body), JetBrains Mono
(endpoints and addresses), through `next/font/google` in `layout.tsx`.

Chart series colours are fixed in `src/components/charts/common.tsx` (`SERIES`), checked for
colour-blind separation and contrast on white. The savings bars use the accent; the projection
uses series 0 (put in) and 3 (earned).

## Rules

- No address, vault name or client brand in the code. The only vault default is the deployer's
  env var.
- Danger states always pair the colour with an icon and text (`Notice` in `ui/primitives.tsx`).
