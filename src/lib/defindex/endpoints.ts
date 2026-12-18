/**
 * Every DeFindex API call this page makes, in plain words. Feeds the "How this is built"
 * section and the endpoint label on each data block. The proxy allowlist
 * (allowlist.ts) must allow each of these and nothing else.
 */

import type { RouteId } from "./allowlist";

export interface EndpointDoc {
  route: RouteId;
  method: "GET";
  path: string;
  params: string;
  feeds: string;
}

export const ENDPOINTS: EndpointDoc[] = [
  {
    route: "vault-history",
    method: "GET",
    path: "/vault/{vault}/history",
    params: "period=all, interval=daily, network",
    feeds:
      "The \"Earning X% 7-day APY\" headline (metrics.period7d.apy), how fast the balance ticks and the Future projection; also share price history, 30-day APY, TVL and flows over time.",
  },
  {
    route: "vault-apy",
    method: "GET",
    path: "/vault/{vault}/apy",
    params: "network",
    feeds:
      "The headline only when a vault is younger than 7 days (labeled just \"APY\"), and the side by side comparison in the APY block.",
  },
  {
    route: "vault-balance",
    method: "GET",
    path: "/vault/{vault}/balance",
    params: "from={user}, network",
    feeds: "The big balance (read from chain) and the user's shares. Refreshed every minute.",
  },
  {
    route: "account",
    method: "GET",
    path: "/account/{user}/vault/{vault}",
    params: "interval=daily, includeEvents=true, network",
    feeds:
      "The daily bars, Earned for each period, the tapped day's balance, earnings and deposits or withdrawals, and the user's performance block.",
  },
  {
    route: "vault",
    method: "GET",
    path: "/vault/{vault}",
    params: "network",
    feeds: "Vault name and asset (which sets the currency), strategies, allocation, fees and roles.",
  },
  {
    route: "vault-fees-history",
    method: "GET",
    path: "/vault/{vault}/fees/history",
    params: "period=90d, interval=daily, network",
    feeds: "Fees locked, distributed and accrued over time.",
  },
  {
    route: "vault-fees-status",
    method: "GET",
    path: "/vault/{vault}/fees/status",
    params: "network",
    feeds: "Fees locked and gains pending per strategy right now.",
  },
  {
    route: "vault-risk",
    method: "GET",
    path: "/vault/{vault}/risk",
    params: "network",
    feeds: "Who holds each role (account, contract, multisig), upgradability, strategy pools.",
  },
  {
    route: "vault-active-users",
    method: "GET",
    path: "/vault/{vault}/active-users",
    params: "period=90d, interval=daily, network",
    feeds: "Holders per day, new and churned.",
  },
  {
    route: "vault-depositors",
    method: "GET",
    path: "/vault/{vault}/depositors",
    params: "limit, sortBy, sortOrder, minBalance, network",
    feeds:
      "Depositor count, status split, concentration and balance distribution. Addresses are removed by this app's proxy.",
  },
  {
    route: "account-events",
    method: "GET",
    path: "/account/{user}/vault/{vault}/events",
    params: "limit, offset, eventType, network",
    feeds: "The user's deposits, withdrawals and transfers, newest first, a page at a time.",
  },
];

export function endpointFor(route: RouteId): EndpointDoc {
  const e = ENDPOINTS.find((x) => x.route === route);
  if (!e) throw new Error(`No endpoint doc for ${route}`);
  return e;
}
