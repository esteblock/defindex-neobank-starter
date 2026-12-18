"use client";

import { useState } from "react";
import { formatAmount, formatCount, formatPercent, money, moneyAxis, toBigInt, toNumber, type AssetFormat } from "@/lib/amount";
import { useAccount, useAccountEvents, useVaultBalance, useVaultInfo, useWalletBalance, type EventType } from "@/lib/queries";
import { explorerBase } from "@/config/brand";
import { BarSeries, MultiLine } from "@/components/charts/SeriesCharts";
import { SERIES } from "@/components/charts/common";
import { Segmented } from "@/components/ui/primitives";
import { Addr, DataBlock, Facts, SplitBar, Table } from "./DataBlock";

const t = (iso: string) => Date.parse(iso);
// Columns that use it say "(UTC)" in the header, so the cells stay short enough for a phone.
const when = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});

export function PositionBlock({ vault, user, asset }: { vault: string; user: string; asset: AssetFormat }) {
  const bal = useVaultBalance(vault, user);
  const acct = useAccount(vault, user);
  const info = useVaultInfo(vault);
  const assetName = info.data?.assets?.[0]?.name ?? null;
  const wallet = useWalletBalance(user, assetName);
  const invested = bal.data?.underlyingBalance?.[0] ?? "0";
  const pos = acct.data?.currentPosition;
  const idle = wallet.data?.stroops ?? null;
  return (
    <DataBlock
      title="Current position"
      calls={[
        { path: "/vault/{vault}/balance", query: "from={user}" },
        { path: "/account/{user}/vault/{vault}", query: "interval=daily&includeEvents=true" },
      ]}
      vault={vault}
      user={user}
      raw={{ balance: bal.data, currentPosition: pos ?? null }}
      loading={bal.isPending || acct.isPending}
      error={bal.error ?? acct.error}
      intro="Shares and their value read from chain, the API's indexed estimate, and the same asset still sitting in the wallet (from Stellar Horizon, since the DeFindex API has no wallet balance endpoint)."
    >
      <div className="flex flex-col gap-5">
        <Facts
          items={[
            { label: "Shares (dfTokens)", value: formatAmount(bal.data?.dfTokens, { ...asset, prefix: "", symbol: "" }), hint: "/balance → dfTokens" },
            { label: "Value in the vault", value: formatAmount(invested, asset), hint: "/balance → underlyingBalance[0]" },
            { label: "Indexed estimate", value: pos ? formatAmount(pos.estimatedValue, asset) : "No position", hint: "currentPosition.estimatedValue" },
            {
              label: "Index updated (UTC)",
              value: pos ? when.format(new Date(pos.lastUpdated)) : "n/a",
              hint: "currentPosition.lastUpdated",
            },
          ]}
        />
        {user.startsWith("G") && wallet.data && idle !== null ? (
          <div>
            <h4 className="mb-2 text-[13px] font-semibold text-ink">Idle in the wallet vs invested</h4>
            <SplitBar
              parts={[
                { label: "Invested", value: toNumber(invested, asset.decimals), text: formatAmount(invested, asset), color: SERIES[0] },
                { label: "In the wallet", value: toNumber(idle, asset.decimals), text: formatAmount(idle, asset), color: SERIES[3] },
              ]}
            />
          </div>
        ) : wallet.data && !wallet.data.funded ? (
          <p className="text-[13px] text-muted">This account does not exist on the network yet.</p>
        ) : wallet.data && idle === null ? (
          <p className="text-[13px] text-muted">The wallet holds no {asset.symbol || "asset"} outside the vault (no trustline).</p>
        ) : null}
      </div>
    </DataBlock>
  );
}

export function PerformanceBlock({ vault, user, asset }: { vault: string; user: string; asset: AssetFormat }) {
  const acct = useAccount(vault, user);
  const p = acct.data?.performance;
  const periods = p ? ([["24 hours", p.period24h], ["7 days", p.period7d], ["30 days", p.period30d]] as const) : [];
  return (
    <DataBlock
      title="Performance"
      calls={[{ path: "/account/{user}/vault/{vault}", query: "interval=daily&includeEvents=true" }]}
      vault={vault}
      user={user}
      raw={acct.data ? { ...acct.data, data: `${acct.data.data.length} points, see the daily series block` } : acct.data}
      loading={acct.isPending}
      error={acct.error}
      intro="What the user put in and took out, what it earned, and the return over rolling windows. ROI and APY are percents. APYs over a few days swing on a young position."
      csv={
        p
          ? {
              filename: `user-performance-${user.slice(0, 6)}.csv`,
              columns: ["window", "apy_percent", "interestEarned", "deposits", "withdrawals"],
              rows: () => periods.map(([w, x]) => [w, x.apy, x.interestEarned, x.deposits, x.withdrawals]),
            }
          : undefined
      }
    >
      {acct.data === null ? (
        <p className="text-[14px] text-muted">This user has no deposits in this vault, so there is no performance to show.</p>
      ) : p ? (
        <div className="flex flex-col gap-5">
          <Facts
            items={[
              { label: "Deposited", value: formatAmount(p.totalDeposited, asset) },
              { label: "Withdrawn", value: formatAmount(p.totalWithdrawn, asset) },
              { label: "Net deposits", value: formatAmount(p.netDeposits, asset) },
              { label: "Earned", value: <span className="text-positive">{formatAmount(p.totalInterestEarned, asset, true)}</span> },
              { label: "ROI", value: formatPercent(p.roi, 4), hint: "earned / net deposits" },
              { label: "Since the first deposit", value: `${formatCount(p.sinceInception.days)} days` },
            ]}
          />
          <Table
            columns={["Window", "APY", "Earned", "Deposits", "Withdrawals"]}
            align={["left", "right", "right", "right", "right"]}
            rows={periods.map(([w, x]) => [
              w,
              formatPercent(x.apy),
              formatAmount(x.interestEarned, asset),
              formatAmount(x.deposits, asset),
              formatAmount(x.withdrawals, asset),
            ])}
          />
        </div>
      ) : null}
    </DataBlock>
  );
}

export function DailySeriesBlock({ vault, user, asset }: { vault: string; user: string; asset: AssetFormat }) {
  const acct = useAccount(vault, user);
  const data = acct.data?.data ?? [];
  const fmt = (v: number) => money(v, asset);
  const axis = (v: number) => moneyAxis(v, asset);
  return (
    <DataBlock
      title="Daily balance and earnings"
      calls={[{ path: "/account/{user}/vault/{vault}", query: "interval=daily&includeEvents=true" }]}
      vault={vault}
      user={user}
      raw={acct.data ? acct.data.data : acct.data}
      loading={acct.isPending}
      error={acct.error}
      wide
      intro={
        <>
          One point per UTC day. The page asks for daily points only and groups weeks and months itself, so each bucket shows
          the balance at its close.
        </>
      }
      csv={{
        filename: `user-daily-${user.slice(0, 6)}.csv`,
        columns: ["timestamp", "shares", "positionValue", "netDeposits", "interestEarned", "interestEarnedPeriod", "vaultPPS", "events"],
        rows: () =>
          data.map((p) => [
            p.timestamp,
            p.shares,
            p.positionValue,
            p.netDeposits,
            p.interestEarned,
            p.interestEarnedPeriod,
            p.vaultPPS,
            (p.events ?? []).map((e) => `${e.type}:${e.assets.map((a) => a.amount).join("+")}`).join(" "),
          ]),
      }}
    >
      {acct.data === null ? (
        <p className="text-[14px] text-muted">No daily history: this user has no deposits in this vault.</p>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <h4 className="mb-2 text-[13px] font-semibold text-ink">Balance and what was put in</h4>
            <MultiLine
              data={data.map((p) => ({
                t: t(p.timestamp),
                balance: toNumber(p.positionValue, asset.decimals),
                net: toNumber(p.netDeposits, asset.decimals),
              }))}
              lines={[
                { key: "balance", label: "Balance (positionValue)", colorIndex: 0 },
                { key: "net", label: "Net deposits", colorIndex: 3, dashed: true },
              ]}
              format={fmt}
              axisFormat={axis}
              stepped
            />
          </div>
          <div>
            <h4 className="mb-2 text-[13px] font-semibold text-ink">Earned per day</h4>
            <BarSeries
              data={data.map((p) => ({ t: t(p.timestamp), v: toNumber(p.interestEarnedPeriod, asset.decimals) }))}
              label="Earned (interestEarnedPeriod)"
              colorIndex={3}
              format={fmt}
              axisFormat={axis}
            />
          </div>
        </div>
      )}
    </DataBlock>
  );
}

const TYPES = ["All", "Deposits", "Withdrawals", "Transfers in", "Transfers out"] as const;
const TYPE_PARAM: Record<(typeof TYPES)[number], EventType | null> = {
  All: null,
  Deposits: "deposit",
  Withdrawals: "withdraw",
  "Transfers in": "transfer_in",
  "Transfers out": "transfer_out",
};
const TYPE_WORD: Record<EventType, string> = {
  deposit: "Deposit",
  withdraw: "Withdrawal",
  transfer_in: "Transfer in",
  transfer_out: "Transfer out",
};
const PAGE = 10;

export function EventsBlock({ vault, user, asset }: { vault: string; user: string; asset: AssetFormat }) {
  const [type, setType] = useState<(typeof TYPES)[number]>("All");
  const [offset, setOffset] = useState(0);
  const events = useAccountEvents(vault, user, { limit: PAGE, offset, eventType: TYPE_PARAM[type] });
  const e = events.data;
  const total = e?.pagination.total ?? 0;
  const query = `limit=${PAGE}&offset=${offset}${TYPE_PARAM[type] ? `&eventType=${TYPE_PARAM[type]}` : ""}`;
  return (
    <DataBlock
      id="events"
      title="Events"
      calls={[{ path: "/account/{user}/vault/{vault}/events", query }]}
      vault={vault}
      user={user}
      raw={e}
      loading={events.isPending}
      error={events.error}
      wide
      intro="Every deposit, withdrawal and share transfer, newest first, with pagination (limit up to 200, offset) and a type filter. The ledger comes as a string."
      csv={{
        filename: `user-events-${user.slice(0, 6)}-${offset}.csv`,
        columns: ["timestamp", "type", "amount", "dfTokenAmount", "ledger", "transactionId"],
        rows: () =>
          (e?.events ?? []).map((x) => [x.timestamp, x.type, x.assets.map((a) => a.amount).join("+"), x.dfTokenAmount, x.ledger, x.transactionId]),
      }}
    >
      <div className="flex flex-col gap-3">
        <div className="hidden sm:block">
          <Segmented
            label="Event type"
            options={TYPES}
            value={type}
            onChange={(v) => {
              setType(v);
              setOffset(0);
            }}
          />
        </div>
        <label className="flex items-center gap-2 text-[13px] text-muted sm:hidden">
          Show
          <select
            className="rounded-lg border border-line bg-surface px-2 py-1.5 text-[14px] text-ink"
            value={type}
            onChange={(ev) => {
              setType(ev.target.value as (typeof TYPES)[number]);
              setOffset(0);
            }}
          >
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        {e && e.events.length === 0 ? (
          <p className="py-4 text-[14px] text-muted">No events of this type.</p>
        ) : (
          <Table
            columns={["When (UTC)", "Type", "Amount", "Shares", "Ledger", "Transaction"]}
            hideOnPhone={[3, 4]}
            align={["left", "left", "right", "right", "right", "left"]}
            rows={(e?.events ?? []).map((x) => {
              const amount = x.assets.reduce((s, a) => s + toBigInt(a.amount), BigInt(0));
              const incoming = x.type === "deposit" || x.type === "transfer_in";
              return [
                when.format(new Date(x.timestamp)),
                TYPE_WORD[x.type],
                <span key="a" className={`whitespace-nowrap ${incoming ? "text-positive" : ""}`}>
                  {incoming ? "+" : "−"}
                  {formatAmount(amount, asset)}
                </span>,
                formatAmount(x.dfTokenAmount, { ...asset, prefix: "", symbol: "" }),
                x.ledger,
                <a
                  key="tx"
                  href={`${explorerBase}/tx/${x.transactionId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono text-[12px] underline decoration-line underline-offset-2 hover:decoration-ink"
                >
                  {x.transactionId.slice(0, 8)}…
                </a>,
              ];
            })}
          />
        )}
        <div className="flex items-center justify-between gap-3 text-[13px]">
          <span className="tabular text-muted">
            {total === 0 ? "0 events" : `${offset + 1} to ${Math.min(offset + PAGE, total)} of ${formatCount(total)}`}
          </span>
          <span className="flex gap-2">
            <button
              type="button"
              disabled={offset === 0 || events.isFetching}
              onClick={() => setOffset(Math.max(0, offset - PAGE))}
              className="rounded-full border border-line px-3 py-1.5 font-medium text-ink hover:bg-sunken disabled:opacity-40"
            >
              Newer
            </button>
            <button
              type="button"
              disabled={offset + PAGE >= total || events.isFetching}
              onClick={() => setOffset(offset + PAGE)}
              className="rounded-full border border-line px-3 py-1.5 font-medium text-ink hover:bg-sunken disabled:opacity-40"
            >
              Older
            </button>
          </span>
        </div>
        <p className="text-[12px] text-muted">
          Holder: <Addr address={user} full />
        </p>
      </div>
    </DataBlock>
  );
}
