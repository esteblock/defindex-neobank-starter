# Wallet

The page connects a wallet only to read its address and put it in `?user=`. It never asks the
wallet to sign.

- `src/lib/wallet-kit.ts`: lazy-loads `@creit-tech/stellar-wallets-kit` (JSR 2.8) in the browser,
  initialised once with `defaultModules()` on mainnet. `listWallets()`, `connectWallet(id)`
  (returns the address), `disconnectWallet()`, `walletErrorMessage()`.
- `src/components/WalletSheet.tsx`: the picker (installed wallets first, "Install" for the rest).
  Opened from "Connect a wallet" in `UserForm` (`AddressForms.tsx`).
- "Clear" next to the user in the context bar removes `?user=` and disconnects the kit.

The kit is never imported at module top level from a server-rendered file; always through
`loadKit()`.
