"use client";

import { useState } from "react";
import { bucketize, earnedIn, rangeStart, toDays, type Range, type Simulation } from "@/lib/aggregate";
import { formatAmount, formatPercent, toNumber, type AssetFormat } from "@/lib/amount";
import { useLiveBalance } from "@/lib/live-balance";
import { useNow } from "@/lib/use-now";
import { useAccount, useAccountEvents, useHeadlineApy, useVaultBalance } from "@/lib/queries";
import { APY_EXPLAINED, apyEndpoint, apyLabel, type ApySource } from "@/lib/headline-apy";
import { InfoTip } from "@/components/ui/InfoTip";
import { project } from "@/lib/aggregate";
import type { AccountEvent } from "@/lib/defindex/types";
import { DevHint } from "@/components/ui/DevHint";
import { Button, ErrorNote, Segmented, Skeleton } from "@/components/ui/primitives";
import { UserForm } from "@/components/AddressForms";
import { BalanceBars, bucketTitle } from "./BalanceBars";
import { BigBalance, FineAmount } from "./Figures";
import { ProjectionBars, SimulationSheet } from "./Future";

type Tab = "1W" | "1M" | "1Y" | "All" | "Future";
const TABS: readonly Tab[] = ["1W", "1M", "1Y", "All", "Future"];
const RANGE: Record<Exclude<Tab, "Future">, Range> = { "1W": "1W", "1M": "1M", "1Y": "1Y", All: "ALL" };
const PERIOD_WORDS: Record<Exclude<Tab, "Future">, string> = {
  "1W": "in the last 7 days",
  "1M": "in the last 30 days",
  "1Y": "in the last 12 months",
  All: "since the first deposit",
};

function Earning({ vault }: { vault: string }) {
  const apy = useHeadlineApy(vault);
  return (
    <DevHint
      info={{
        endpoint: apyEndpoint(apy.source),
        calc:
          apy.source === "api"
            ? "Fallback: the vault has no 7-day APY yet, so this is the API's /apy (percent, net of fees, window and band set per vault)."
            : "Annualized change in share price over the last 7 days, net of fees, not clamped. Falls back to /apy when the vault is younger than 7 days.",
      }}
    >
      <div className="relative flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] font-medium text-ink">
        <span aria-hidden className="h-2 w-2 rounded-full bg-positive" />
        {apy.isPending ? (
          <Skeleton className="h-5 w-40" />
        ) : apy.value === null || apy.source === null ? (
          <span className="text-muted">APY not published yet</span>
        ) : (
          <>
            <span>
              Earning <span className="tabular font-semibold">{formatPercent(apy.value)}</span>
            </span>
            <span className="text-[13px] font-normal text-muted">{apyLabel(apy.source)}</span>
            <InfoTip label={`About the ${apyLabel(apy.source)}`}>{APY_EXPLAINED[apy.source]}</InfoTip>
          </>
        )}
      </div>
    </DevHint>
  );
}

function Pill({ tone, children }: { tone: "in" | "out"; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium ${
        tone === "in" ? "bg-positive/10 text-positive" : "bg-sunken text-ink"
      }`}
    >
      <span
        aria-hidden
        className={`block h-[7px] w-[7px] rounded-full ${tone === "in" ? "bg-positive" : "border-[1.5px] border-ink"}`}
      />
      {children}
    </span>
  );
}

const EVENT_WORDS: Record<AccountEvent["type"], string> = {
  deposit: "Deposit",
  withdraw: "Withdrawal",
  transfer_in: "Received",
  transfer_out: "Sent",
};
const eventDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function RecentActivity({ vault, user, asset }: { vault: string; user: string; asset: AssetFormat }) {
  const events = useAccountEvents(vault, user, { limit: 10, offset: 0, eventType: null });
  const list = events.data?.events.slice(0, 3) ?? [];
  if (events.isPending) return <Skeleton className="h-24 w-full rounded-2xl" />;
  if (events.isError || list.length === 0) return null;
  return (
    <DevHint block info={{ endpoint: "GET /account/{user}/vault/{vault}/events?limit=10&offset=0", calc: "The three newest events." }}>
      <section aria-label="Recent activity">
        <div className="mb-1 flex items-baseline justify-between">
          <h3 className="text-sm font-semibold text-ink">Recent activity</h3>
          <a href="#events" className="text-[13px] text-muted underline-offset-2 hover:text-ink hover:underline">
            See all {events.data?.pagination.total ?? ""}
          </a>
        </div>
        <ul className="divide-y divide-line">
          {list.map((e) => {
            const incoming = e.type === "deposit" || e.type === "transfer_in";
            const amount = e.assets.reduce((s, a) => s + BigInt(a.amount), BigInt(0));
            return (
              <li key={`${e.transactionId}-${e.type}-${e.dfTokenAmount}`} className="flex items-center gap-3 py-2.5">
                <span
                  aria-hidden
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base ${
                    incoming ? "bg-positive/10 text-positive" : "bg-sunken text-ink"
                  }`}
                >
                  {incoming ? "+" : "−"}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] text-ink">{EVENT_WORDS[e.type]}</span>
                  <span className="block text-[12px] text-muted">{eventDate.format(new Date(e.timestamp))}</span>
                </span>
                <span className={`tabular text-[15px] font-medium ${incoming ? "text-positive" : "text-ink"}`}>
                  {incoming ? "+" : "−"}
                  {formatAmount(amount, asset)}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </DevHint>
  );
}

/** Future tab: projection at the vault's APY, editable in a sheet. */
function FuturePanel({
  apy,
  apySource,
  balance,
  asset,
  sim,
  setSim,
}: {
  apy: number | null;
  apySource: ApySource | null;
  balance: number;
  asset: AssetFormat;
  sim: Simulation;
  setSim: (s: Simulation) => void;
}) {
  const [editing, setEditing] = useState(false);
  const points = project(sim, apy ?? 0);
  const last = points[points.length - 1];
  const years = sim.years === 1 ? "1 year" : `${sim.years} years`;
  return (
    <div>
      <DevHint
        info={{
          endpoint: apyEndpoint(apySource),
          calc: "The same APY as the headline, compounded monthly at (1 + APY)^(1/12) - 1, computed in the browser. A one-time amount goes in now, a monthly amount at the end of each month.",
        }}
      >
        <div className="text-[13px] text-muted">
          In {years}
          {apy !== null ? `, at the ${apyLabel(apySource)} of ${formatPercent(apy)}` : ""}
        </div>
        <div className="mt-1">
          <BigBalance value={Math.round(last.total * 100) / 100} asset={{ ...asset, decimals: 2 }} />
        </div>
        <div className="mt-2 text-[15px] text-ink">
          Earned <span className="font-medium text-positive">{formatAmount(BigInt(Math.round(last.earned * 10 ** asset.decimals)), asset, true)}</span>{" "}
          <span className="text-muted">
            estimated, {sim.mode === "monthly" ? `adding ${formatAmount(BigInt(Math.round(sim.amount * 10 ** asset.decimals)), asset)} a month` : sim.amount > 0 ? `adding ${formatAmount(BigInt(Math.round(sim.amount * 10 ** asset.decimals)), asset)} now` : "adding nothing"}
          </span>
        </div>
      </DevHint>
      <div className="mt-5">
        <ProjectionBars points={points} asset={asset} />
      </div>
      <Button variant="secondary" className="mt-4 w-full" onClick={() => setEditing(true)}>
        Edit simulation
      </Button>
      {editing ? (
        <SimulationSheet
          open
          onClose={() => setEditing(false)}
          sim={sim}
          balance={balance}
          apy={apy}
          apySource={apySource}
          asset={asset}
          onApply={setSim}
        />
      ) : null}
    </div>
  );
}

/**
 * The end-user savings screen: APY headline, live balance, what it earned in the chosen
 * period, balance bars with deposit and withdrawal marks, period tabs and a projection.
 * Without a user it shows the vault's rate, asks for a user and offers the projection.
 */
export function SavingsCard({
  vault,
  vaultName,
  user,
  userError,
  rawUser,
  asset,
  onUser,
}: {
  vault: string;
  vaultName: string;
  user: string | null;
  userError: string | null;
  rawUser: string | null;
  asset: AssetFormat;
  onUser: (user: string) => void;
}) {
  const apy = useHeadlineApy(vault);
  const apyValue = apy.value;
  const apySource = apy.source;

  if (!user) {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <Earning vault={vault} />
          <h1 className="font-display mt-2 text-[26px] leading-tight font-bold text-ink">{vaultName}</h1>
        </div>
        <div className="rounded-3xl bg-sunken p-4">
          <h2 className="text-[15px] font-semibold text-ink">Whose savings?</h2>
          <p className="mt-1 mb-3 text-[13px] text-muted">
            Add the address of someone who deposited in this vault, or connect your wallet.
          </p>
          <UserForm key={rawUser ?? ""} vault={vault} initial={rawUser ?? ""} initialError={userError} onSubmit={onUser} compact />
        </div>
        <NoUserFuture apy={apyValue} apySource={apySource} asset={asset} />
      </div>
    );
  }
  return <UserSavings key={`${vault}-${user}`} vault={vault} user={user} asset={asset} apy={apyValue} apySource={apySource} />;
}

function NoUserFuture({ apy, apySource, asset }: { apy: number | null; apySource: ApySource | null; asset: AssetFormat }) {
  const [sim, setSim] = useState<Simulation>({ start: 0, amount: 1000, mode: "once", years: 5 });
  return (
    <section aria-label="Projection">
      <h2 className="mb-3 text-sm font-semibold text-ink">What a deposit could earn</h2>
      <FuturePanel apy={apy} apySource={apySource} balance={0} asset={asset} sim={sim} setSim={setSim} />
    </section>
  );
}

function UserSavings({
  vault,
  user,
  asset,
  apy,
  apySource,
}: {
  vault: string;
  user: string;
  asset: AssetFormat;
  apy: number | null;
  apySource: ApySource | null;
}) {
  const now = useNow();
  const bal = useVaultBalance(vault, user);
  const acct = useAccount(vault, user);
  const [tab, setTab] = useState<Tab>("1W");
  const [selected, setSelected] = useState<number | null>(null);
  const real = bal.data?.underlyingBalance?.[0] ?? null;
  const shares = bal.data?.dfTokens ?? null;
  const live = useLiveBalance(vault, user, real, shares, apy, asset.decimals);
  const balanceNow = live.value ?? 0;
  const [sim, setSim] = useState<Simulation | null>(null);
  const simulation: Simulation = sim ?? { start: balanceNow, amount: 100, mode: "monthly", years: 5 };

  const days = acct.data ? toDays(acct.data.data ?? [], now) : [];
  const range = tab === "Future" ? null : RANGE[tab];
  const buckets = range ? bucketize(days, range, now) : [];
  const chosen = selected !== null ? buckets[selected] : undefined;
  const earnedApi = earnedIn(buckets);
  const earnedLive =
    toNumber(earnedApi, asset.decimals) + (range ? live.aheadSince(Math.max(rangeStart(range, days, now), 0)) : 0);

  const loading = bal.isPending || acct.isPending;
  const noPosition = acct.data === null && (real === null || real === "0");

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <Earning vault={vault} />
        {live.live ? (
          <span className="text-[12px] text-muted" title="Between refreshes the balance grows at the current APY">
            Live
          </span>
        ) : null}
      </div>

      {tab === "Future" ? (
        <FuturePanel apy={apy} apySource={apySource} balance={balanceNow} asset={asset} sim={simulation} setSim={setSim} />
      ) : (
        <>
          <div aria-live="off">
            {chosen ? (
              <>
                <div className="flex items-center justify-between gap-3">
                  <div className="text-[13px] text-muted">{bucketTitle(chosen)}</div>
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="rounded-full px-2 py-0.5 text-[13px] text-muted hover:bg-sunken hover:text-ink"
                  >
                    Back to today
                  </button>
                </div>
                <DevHint
                  info={{
                    endpoint: "GET /account/{user}/vault/{vault}?interval=daily&includeEvents=true → data[].positionValue",
                    calc: "Balance at the close of the last day in this bar.",
                  }}
                >
                  <div className="mt-1">
                    <BigBalance value={toNumber(chosen.balance, asset.decimals)} asset={asset} />
                  </div>
                </DevHint>
                <DevHint
                  info={{
                    endpoint: "GET /account/{user}/vault/{vault}?interval=daily → data[].interestEarnedPeriod",
                    calc: "Sum of the daily interestEarnedPeriod in this bar (amounts under 0.0001 treated as zero).",
                  }}
                >
                  <div className="mt-2 text-[15px] text-ink">
                    Earned{" "}
                    <span className="font-medium text-positive">
                      <FineAmount value={toNumber(chosen.earned, asset.decimals)} asset={asset} />
                    </span>{" "}
                    <span className="text-muted">{chosen.grain === "day" ? "that day" : chosen.grain === "week" ? "that week" : "that month"}</span>
                  </div>
                </DevHint>
                <DevHint
                  info={{
                    endpoint: "GET /account/{user}/vault/{vault}?includeEvents=true → data[].events[]",
                    calc: "Deposits and transfers in, withdrawals and transfers out, summed per bar.",
                  }}
                >
                  <div className="mt-2.5 flex min-h-7 flex-wrap gap-2">
                    {chosen.deposited > BigInt(0) ? <Pill tone="in">Added {formatAmount(chosen.deposited, asset)}</Pill> : null}
                    {chosen.received > BigInt(0) ? <Pill tone="in">Received {formatAmount(chosen.received, asset)}</Pill> : null}
                    {chosen.withdrawn > BigInt(0) ? <Pill tone="out">Withdrew {formatAmount(chosen.withdrawn, asset)}</Pill> : null}
                    {chosen.sent > BigInt(0) ? <Pill tone="out">Sent {formatAmount(chosen.sent, asset)}</Pill> : null}
                    {!chosen.active ? <span className="text-[13px] text-muted">No balance yet</span> : null}
                    {chosen.active && chosen.deposited + chosen.received + chosen.withdrawn + chosen.sent === BigInt(0) ? (
                      <span className="text-[13px] text-muted">No deposits or withdrawals</span>
                    ) : null}
                  </div>
                </DevHint>
              </>
            ) : (
              <>
                <div className="text-[13px] text-muted">Balance</div>
                <DevHint
                  info={{
                    endpoint: ["GET /vault/{vault}/balance?from={user} → underlyingBalance[0]", apyEndpoint(apySource)],
                    calc: "The on-chain balance, refreshed every minute, growing between refreshes at the APY. It never goes backwards unless shares change.",
                  }}
                >
                  <div className="mt-1 min-h-[52px]">
                    {loading ? <Skeleton className="h-12 w-56" /> : <BigBalance value={balanceNow} asset={asset} />}
                  </div>
                </DevHint>
                <DevHint
                  info={{
                    endpoint: "GET /account/{user}/vault/{vault}?interval=daily → data[].interestEarnedPeriod",
                    calc: "Sum of the daily earnings in the period, plus what the live balance has added since the last real value.",
                  }}
                >
                  <div className="mt-2 min-h-[24px] text-[15px] text-ink">
                    {acct.isPending ? (
                      <Skeleton className="h-5 w-48" />
                    ) : noPosition ? (
                      <span className="text-muted">No deposits in this vault yet.</span>
                    ) : (
                      <>
                        Earned{" "}
                        <span className="font-medium text-positive">
                          <FineAmount value={earnedLive} asset={asset} />
                        </span>{" "}
                        <span className="text-muted">{PERIOD_WORDS[tab as Exclude<Tab, "Future">]}</span>
                      </>
                    )}
                  </div>
                </DevHint>
                <div className="mt-2.5 min-h-7" />
              </>
            )}
          </div>

          {acct.isError ? <ErrorNote error={acct.error} what="the balance history" /> : null}
          {bal.isError ? <ErrorNote error={bal.error} what="the balance" /> : null}

          <DevHint
            block
            info={{
              endpoint: "GET /account/{user}/vault/{vault}?interval=daily&includeEvents=true",
              calc: "Daily points grouped in the browser: days for 1W and 1M, months for 1Y, and days, weeks or months for All by age. Each bar is the balance at the bar's close.",
            }}
          >
            {acct.isPending ? (
              <Skeleton className="h-[188px] w-full rounded-2xl" />
            ) : (
              <BalanceBars buckets={buckets} asset={asset} selected={selected} onSelect={setSelected} />
            )}
          </DevHint>
          <div className="flex items-center gap-4 text-[12px] text-muted" aria-hidden>
            <span className="flex items-center gap-1.5">
              <span className="block h-[7px] w-[7px] rounded-full bg-positive" /> Added
            </span>
            <span className="flex items-center gap-1.5">
              <span className="block h-[7px] w-[7px] rounded-full border-[1.5px] border-ink" /> Withdrew
            </span>
            <span className="ml-auto">Tap a bar for that day</span>
          </div>
        </>
      )}

      <Segmented
        label="Period"
        options={TABS}
        value={tab}
        onChange={(t) => {
          setTab(t);
          setSelected(null);
        }}
      />

      {tab !== "Future" ? <RecentActivity vault={vault} user={user} asset={asset} /> : null}
    </div>
  );
}
