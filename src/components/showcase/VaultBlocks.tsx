"use client";

import { formatAmount, formatCount, formatPercent, money, moneyAxis, toNumber, type AssetFormat } from "@/lib/amount";
import {
  useActiveUsers,
  useDepositorThresholds,
  useDepositorsTop,
  useFeeHistory,
  useFeeStatus,
  useHeadlineApy,
  useVaultApy,
  useVaultHistory,
  useVaultInfo,
  useVaultRisk,
} from "@/lib/queries";
import { useInView } from "@/lib/use-in-view";
import { BarSeries, FlowsChart, MultiLine, TimeSeries } from "@/components/charts/SeriesCharts";
import { SERIES } from "@/components/charts/common";
import { Addr, DataBlock, Facts, SplitBar, Table } from "./DataBlock";

const bps = (v: number | undefined) => (v === undefined ? "n/a" : `${(v / 100).toFixed(2)}%`);
const t = (iso: string) => Date.parse(iso);

export function VaultInfoBlock({ vault, asset }: { vault: string; asset: AssetFormat }) {
  const info = useVaultInfo(vault);
  const v = info.data;
  const funds = v?.totalManagedFunds?.[0];
  const total = toNumber(funds?.total_amount ?? "0", asset.decimals);
  const names = new Map(v?.assets.flatMap((a) => a.strategies.map((s) => [s.address, s] as const)) ?? []);
  const allocations = funds?.strategy_allocations ?? [];
  return (
    <DataBlock
      title="Vault"
      calls={[{ path: "/vault/{vault}" }]}
      vault={vault}
      raw={v}
      loading={info.isPending}
      error={info.error}
      wide
      intro="Name, asset, where the money is right now, fees and who controls the vault. Read live from the contract."
      csv={{
        filename: `vault-strategies-${vault.slice(0, 6)}.csv`,
        columns: ["strategy_address", "name", "paused", "amount_stroops", "share"],
        rows: () =>
          allocations.map((a) => [
            a.strategy_address,
            names.get(a.strategy_address)?.name ?? "",
            a.paused,
            a.amount,
            total > 0 ? toNumber(a.amount, asset.decimals) / total : 0,
          ]),
      }}
    >
      {v ? (
        <div className="flex flex-col gap-5">
          <Facts
            items={[
              { label: "Name", value: v.name.replace(/^DeFindex-Vault-/, "") },
              { label: "Share token", value: v.symbol },
              { label: "Asset", value: v.assets.map((a) => a.symbol).join(", "), hint: v.assets[0] ? <Addr address={v.assets[0].address} /> : null },
              { label: "Total managed", value: formatAmount(funds?.total_amount, asset) },
              { label: "Vault fee", value: bps(v.feesBps?.vaultFee), hint: "of the gains" },
              { label: "Protocol share", value: bps(v.feesBps?.defindexFee), hint: "of the vault fee" },
            ]}
          />
          {funds ? (
            <div>
              <h4 className="mb-2 text-[13px] font-semibold text-ink">Idle vs invested</h4>
              <SplitBar
                parts={[
                  { label: "Invested", value: toNumber(funds.invested_amount, asset.decimals), text: formatAmount(funds.invested_amount, asset), color: SERIES[0] },
                  { label: "Idle", value: toNumber(funds.idle_amount, asset.decimals), text: formatAmount(funds.idle_amount, asset), color: SERIES[3] },
                ]}
              />
            </div>
          ) : null}
          <div>
            <h4 className="mb-1 text-[13px] font-semibold text-ink">Strategies and allocation</h4>
            <Table
              columns={["Strategy", "Address", "Allocated", "Share"]}
              hideOnPhone={[1]}
              align={["left", "left", "right", "right"]}
              rows={allocations.map((a) => {
                const amount = toNumber(a.amount, asset.decimals);
                return [
                  <span key="n">
                    {names.get(a.strategy_address)?.name ?? "Strategy"}
                    {a.paused ? <span className="ml-1 text-[11px] text-danger">paused</span> : null}
                  </span>,
                  <Addr key="a" address={a.strategy_address} />,
                  formatAmount(a.amount, asset),
                  total > 0 ? `${((amount / total) * 100).toFixed(1)}%` : "n/a",
                ];
              })}
            />
          </div>
          <div>
            <h4 className="mb-1 text-[13px] font-semibold text-ink">Roles</h4>
            <Table
              columns={["Role", "Address"]}
              rows={Object.entries(v.roles ?? {}).map(([role, address]) => [
                role.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase()),
                <Addr key="a" address={address} full />,
              ])}
            />
          </div>
        </div>
      ) : null}
    </DataBlock>
  );
}

export function RiskBlock({ vault, asset }: { vault: string; asset: AssetFormat }) {
  const [ref, seen] = useInView<HTMLDivElement>();
  const risk = useVaultRisk(vault, seen);
  const r = risk.data;
  return (
    <div ref={ref} className="min-w-0">
      <DataBlock
        title="Roles and code"
        calls={[{ path: "/vault/{vault}/risk" }]}
        vault={vault}
        raw={r}
        loading={!seen || risk.isPending}
        error={risk.error}
        intro="What kind of key holds each role, whether the code can be upgraded, and the pool behind each strategy."
        csv={{
          filename: `vault-risk-${vault.slice(0, 6)}.csv`,
          columns: ["strategy_address", "name", "paused", "allocated_stroops", "share_of_vault", "pool_protocol", "pool_status", "pool_utilization"],
          rows: () =>
            (r?.strategies ?? []).map((s) => [s.address, s.name, s.paused, s.allocated, s.shareOfVault, s.pool?.protocol, s.pool?.statusLabel, s.pool?.utilization]),
        }}
      >
        {r ? (
          <div className="flex flex-col gap-4">
            <Facts
              items={[
                { label: "Upgradable", value: r.code.upgradable ? "Yes" : "No" },
                {
                  label: "Upgrade timelock",
                  value: r.code.upgradeTimelockSeconds === null ? "n/a" : r.code.upgradeTimelockSeconds === 0 ? "None" : `${r.code.upgradeTimelockSeconds} s`,
                },
                { label: "Code hash", value: <span className="font-mono text-[12px]">{r.code.wasmHash.slice(0, 12)}…</span> },
              ]}
            />
            <Table
              columns={["Role", "Kind", "Holder"]}
              rows={Object.entries(r.roles).map(([role, h]) => [
                role.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase()),
                h.label ? `${h.kind}: ${h.label}` : h.kind,
                <Addr key="a" address={h.address} />,
              ])}
            />
            <Table
              columns={["Strategy", "Share", "Pool"]}
              align={["left", "right", "left"]}
              rows={r.strategies.map((s) => [
                s.name,
                `${(s.shareOfVault * 100).toFixed(1)}%`,
                s.pool ? `${s.pool.protocol}, ${s.pool.statusLabel}, ${(s.pool.utilization * 100).toFixed(1)}% used` : "No pool data",
              ])}
            />
            <p className="text-[12px] text-muted">Allocated amounts are in {asset.symbol || "the asset"}; the raw JSON has them in stroops.</p>
          </div>
        ) : null}
      </DataBlock>
    </div>
  );
}

export function ApyBlock({ vault }: { vault: string }) {
  const apy = useVaultApy(vault);
  const history = useVaultHistory(vault);
  const headline = useHeadlineApy(vault);
  const m = history.data?.metrics;
  return (
    <DataBlock
      title="APY and how it is computed"
      calls={[{ path: "/vault/{vault}/history", query: "period=all&interval=daily" }, { path: "/vault/{vault}/apy" }]}
      vault={vault}
      raw={{ history_metrics: m, apy: apy.data }}
      loading={apy.isPending || history.isPending}
      error={apy.error ?? history.error}
      intro={
        <>
          APY is the yearly growth of the share price (PPS), net of fees. The savings screen shows the 7-day APY from{" "}
          <code className="font-mono">/history</code>: the share price change over the last 7 days, annualized, not clamped. It
          falls back to <code className="font-mono">/apy</code> only when a vault is younger than 7 days.
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Facts
          items={[
            {
              label: "7-day APY (from share price)",
              value: formatPercent(m?.period7d?.apy),
              hint: headline.source === "7d" ? "metrics.period7d.apy, used at the top" : "metrics.period7d.apy",
            },
            {
              label: "APY shown by the API",
              value: formatPercent(apy.data?.apy),
              hint: headline.source === "api" ? "/vault/{vault}/apy, used at the top" : "/vault/{vault}/apy",
            },
          ]}
        />
        <p className="text-[12.5px] leading-relaxed text-muted">
          The API value may use a different window or a display band, set per vault, so the two can differ.
        </p>
        <Facts
          items={[
            { label: "30-day APY", value: formatPercent(m?.period30d?.apy), hint: "metrics.period30d.apy" },
            { label: "Share price change, 7 days", value: formatPercent(m?.period7d?.ppsChange, 4), hint: "ppsChange (a percent)" },
            { label: "Share price change, 30 days", value: formatPercent(m?.period30d?.ppsChange, 4) },
            {
              label: "Since inception, annualized",
              value: formatPercent(m?.fullPeriod?.annualizedReturn),
              hint: m?.fullPeriod ? `${m.fullPeriod.days} days, ${formatPercent(m.fullPeriod.totalReturn, 4)} total` : undefined,
            },
          ]}
        />
      </div>
    </DataBlock>
  );
}

export function SharePriceBlock({ vault }: { vault: string }) {
  const history = useVaultHistory(vault);
  const data = history.data?.data ?? [];
  return (
    <DataBlock
      title="Share price history"
      calls={[{ path: "/vault/{vault}/history", query: "period=all&interval=daily" }]}
      vault={vault}
      raw={history.data ? { ...history.data, data: `${data.length} points, see the CSV` } : undefined}
      loading={history.isPending}
      error={history.error}
      intro="Price of one vault share in the asset, per day. It is recorded at deposits and withdrawals and carried forward, so it moves in steps."
      csv={{
        filename: `vault-pps-${vault.slice(0, 6)}.csv`,
        columns: ["timestamp", "vaultPPS", "ppsChangeFromPrevious", "totalSupply"],
        rows: () => data.map((p) => [p.timestamp, p.vaultPPS, p.ppsChangeFromPrevious, p.totalSupply]),
      }}
    >
      <TimeSeries
        data={data.map((p) => ({ t: t(p.timestamp), v: p.vaultPPS }))}
        label="Share price"
        format={(v) => v.toFixed(7)}
        axisFormat={(v) => v.toFixed(4)}
        stepped
      />
    </DataBlock>
  );
}

export function TvlFlowsBlock({ vault, asset }: { vault: string; asset: AssetFormat }) {
  const history = useVaultHistory(vault);
  const h = history.data;
  const data = h?.data ?? [];
  const m = h?.metrics;
  const fmt = (v: number) => money(v, asset);
  const axis = (v: number) => moneyAxis(v, asset);
  return (
    <DataBlock
      title="TVL and flows"
      calls={[{ path: "/vault/{vault}/history", query: "period=all&interval=daily" }]}
      vault={vault}
      raw={h ? { ...h, data: `${data.length} points, see the CSV` } : undefined}
      loading={history.isPending}
      error={history.error}
      wide
      intro="Money in the vault per day, and what came in and went out. The totals are for the whole period."
      csv={{
        filename: `vault-history-${vault.slice(0, 6)}.csv`,
        columns: ["timestamp", "totalManagedFunds", "periodDeposits", "periodWithdrawals", "netDeposits", "periodGains", "periodFees", "vaultPPS"],
        rows: () => data.map((p) => [p.timestamp, p.totalManagedFunds, p.periodDeposits, p.periodWithdrawals, p.netDeposits, p.periodGains, p.periodFees, p.vaultPPS]),
      }}
    >
      {h ? (
        <div className="flex flex-col gap-5">
          <Facts
            items={[
              { label: "Deposited, all time", value: formatAmount(m?.totalDeposits, asset) },
              { label: "Withdrawn, all time", value: formatAmount(m?.totalWithdrawals, asset) },
              { label: "Unique depositors", value: formatCount(m?.uniqueDepositors), hint: "a string in the response" },
              { label: "Transactions", value: formatCount(m?.totalTransactions) },
              { label: "Rebalances", value: formatCount(m?.totalRebalances) },
              { label: "Gains, all time", value: formatAmount(m?.fullPeriod?.totalGains, asset) },
            ]}
          />
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <h4 className="mb-2 text-[13px] font-semibold text-ink">Total value locked</h4>
              <TimeSeries data={data.map((p) => ({ t: t(p.timestamp), v: toNumber(p.totalManagedFunds, asset.decimals) }))} label="TVL" kind="area" format={fmt} axisFormat={axis} />
            </div>
            <div>
              <h4 className="mb-2 text-[13px] font-semibold text-ink">Deposits and withdrawals per day</h4>
              <FlowsChart
                data={data.map((p) => ({
                  t: t(p.timestamp),
                  inflow: toNumber(p.periodDeposits, asset.decimals),
                  outflow: toNumber(p.periodWithdrawals, asset.decimals),
                }))}
                inLabel="Deposits"
                outLabel="Withdrawals"
                format={fmt}
                axisFormat={axis}
              />
            </div>
          </div>
        </div>
      ) : null}
    </DataBlock>
  );
}

export function FeesBlock({ vault, asset }: { vault: string; asset: AssetFormat }) {
  const [ref, seen] = useInView<HTMLDivElement>();
  const fees = useFeeHistory(vault, seen);
  const status = useFeeStatus(vault, seen);
  const f = fees.data;
  const firstActive = (f?.data ?? []).findIndex((p) => p.accruedGross !== "0" || p.lockedFeesGross !== "0");
  const data = firstActive < 0 ? [] : (f?.data ?? []).slice(Math.max(0, firstActive - 1));
  return (
    <div ref={ref} className="min-w-0 md:col-span-2">
      <DataBlock
        title="Fees"
        calls={[{ path: "/vault/{vault}/fees/history", query: "period=90d&interval=daily" }, { path: "/vault/{vault}/fees/status" }]}
        vault={vault}
        raw={{ history: f ? { ...f, data: `${f.data.length} points, see the CSV` } : undefined, status: status.data }}
        loading={!seen || fees.isPending || status.isPending}
        error={fees.error ?? status.error}
        intro="Fees locked in strategies, fees already paid out, and the total accrued (locked plus paid), per day. Gross amounts, before the protocol share."
        csv={{
          filename: `vault-fees-${vault.slice(0, 6)}.csv`,
          columns: ["timestamp", "lockedFeesGross", "distributedCumulativeGross", "accruedGross", "earnedInBucketGross", "distributedInBucketGross"],
          rows: () => (f?.data ?? []).map((p) => [p.timestamp, p.lockedFeesGross, p.distributedCumulativeGross, p.accruedGross, p.earnedInBucketGross, p.distributedInBucketGross]),
        }}
      >
        <div className="flex flex-col gap-5">
          <Facts
            items={[
              { label: "Locked now", value: formatAmount(f?.totals.lockedAtEnd, asset), hint: "receiver's share" },
              { label: "Paid out to date", value: formatAmount(f?.totals.distributedToDate, asset), hint: "receiver's share" },
              { label: "Earned in the 90 days", value: formatAmount(f?.totals.earnedInRange, asset), hint: "receiver's share" },
            ]}
          />
          <MultiLine
            data={data.map((p) => ({
              t: t(p.timestamp),
              accrued: toNumber(p.accruedGross, asset.decimals),
              locked: toNumber(p.lockedFeesGross, asset.decimals),
              paid: toNumber(p.distributedCumulativeGross, asset.decimals),
            }))}
            lines={[
              { key: "accrued", label: "Accrued", colorIndex: 0 },
              { key: "locked", label: "Locked", colorIndex: 2, dashed: true },
              { key: "paid", label: "Paid out", colorIndex: 3 },
            ]}
            format={(v) => money(v, asset)}
            axisFormat={(v) => moneyAxis(v, asset)}
          />
          {status.data ? (
            <Table
              columns={["Strategy", "Fees locked", "Gains pending"]}
              align={["left", "right", "right"]}
              rows={status.data.strategies.map((s) => [s.strategyName, formatAmount(s.lockedFees, asset), formatAmount(s.pendingGains, asset)])}
            />
          ) : null}
        </div>
      </DataBlock>
    </div>
  );
}

export function ActiveUsersBlock({ vault }: { vault: string }) {
  const [ref, seen] = useInView<HTMLDivElement>();
  const au = useActiveUsers(vault, seen);
  const all = au.data?.data ?? [];
  const first = all.findIndex((p) => p.activeUsers > 0 || p.newUsers > 0);
  const data = first < 0 ? [] : all.slice(Math.max(0, first - 1));
  const last = all[all.length - 1];
  return (
    <div ref={ref} className="min-w-0">
      <DataBlock
        title="Active users"
        calls={[{ path: "/vault/{vault}/active-users", query: "period=90d&interval=daily" }]}
        vault={vault}
        raw={au.data}
        loading={!seen || au.isPending}
        error={au.error}
        intro="Holders with a balance each day, and how many joined and left. 90 days is the longest window."
        csv={{
          filename: `vault-active-users-${vault.slice(0, 6)}.csv`,
          columns: ["date", "activeUsers", "newUsers", "churnedUsers"],
          rows: () => all.map((p) => [p.date, p.activeUsers, p.newUsers, p.churnedUsers]),
        }}
      >
        <div className="flex flex-col gap-4">
          <Facts
            items={[
              { label: "Holders today", value: formatCount(last?.activeUsers) },
              { label: "New today", value: formatCount(last?.newUsers) },
              { label: "Left today", value: formatCount(last?.churnedUsers) },
            ]}
          />
          <div>
            <h4 className="mb-2 text-[13px] font-semibold text-ink">Holders per day</h4>
            <TimeSeries data={data.map((p) => ({ t: t(p.date), v: p.activeUsers }))} label="Holders" format={(v) => formatCount(v)} />
          </div>
          <div>
            <h4 className="mb-2 text-[13px] font-semibold text-ink">New holders per day</h4>
            <BarSeries data={data.map((p) => ({ t: t(p.date), v: p.newUsers }))} label="New holders" colorIndex={2} format={(v) => formatCount(v)} />
          </div>
        </div>
      </DataBlock>
    </div>
  );
}

/** Thresholds in whole units for the balance distribution. */
const THRESHOLDS = [10, 100, 1_000, 10_000, 100_000];

export function DepositorsBlock({ vault, asset }: { vault: string; asset: AssetFormat }) {
  const [ref, seen] = useInView<HTMLDivElement>();
  const top = useDepositorsTop(vault, seen);
  const unit = BigInt(10) ** BigInt(asset.decimals);
  const below = THRESHOLDS.map((x) => (BigInt(x) * unit).toString());
  const thresholdQueries = useDepositorThresholds(vault, below, seen && top.isSuccess);
  const dd = top.data;
  const agg = dd?.aggregates;
  const totalBalance = toNumber(agg?.assets?.[0]?.totalBalance ?? "0", asset.decimals);
  const balances = (dd?.depositors ?? []).map((x) => toNumber(x.estimatedValue, asset.decimals));
  const share = (n: number) => (totalBalance > 0 ? balances.slice(0, n).reduce((s, v) => s + v, 0) / totalBalance : 0);
  const baseInactive = agg?.inactiveDepositors ?? 0;
  const baseInactiveBalance = toNumber(agg?.assets?.[0]?.inactiveBalance ?? "0", asset.decimals);
  const ready = thresholdQueries.every((q) => q.isSuccess);
  const total = dd?.total ?? 0;
  // With minBalance = X the API counts holders below X as inactive; subtract the base count
  // (holders inactive for other reasons) to get "holders below X".
  const cum = thresholdQueries.map((q) => ({
    count: Math.max(0, (q.data?.aggregates.inactiveDepositors ?? 0) - baseInactive),
    balance: Math.max(0, toNumber(q.data?.aggregates.assets?.[0]?.inactiveBalance ?? "0", asset.decimals) - baseInactiveBalance),
  }));
  const rows = THRESHOLDS.map((x, i) => {
    const prev = i === 0 ? { count: 0, balance: 0 } : cum[i - 1];
    return { label: i === 0 ? `Under ${moneyAxis(x, asset)}` : `${moneyAxis(THRESHOLDS[i - 1], asset)} to ${moneyAxis(x, asset)}`, count: cum[i].count - prev.count, balance: cum[i].balance - prev.balance };
  });
  rows.push({
    label: `${moneyAxis(THRESHOLDS[THRESHOLDS.length - 1], asset)} and more`,
    count: Math.max(0, total - (cum[cum.length - 1]?.count ?? 0) - baseInactive),
    balance: Math.max(0, totalBalance - (cum[cum.length - 1]?.balance ?? 0) - baseInactiveBalance),
  });
  const maxCount = Math.max(...rows.map((r) => r.count), 1);
  return (
    <div ref={ref} className="min-w-0 md:col-span-2">
      <DataBlock
        title="Depositors"
        calls={[
          { path: "/vault/{vault}/depositors", query: "limit=100&sortBy=balance&sortOrder=desc" },
          { path: "/vault/{vault}/depositors", query: `limit=1&minBalance={X} for X in ${THRESHOLDS.join(", ")} ${asset.symbol || "units"}` },
        ]}
        vault={vault}
        raw={dd ? { ...dd, depositors: `${dd.depositors.length} rows, addresses removed by this app's proxy` } : undefined}
        loading={!seen || top.isPending}
        error={top.error}
        wide
        intro={
          <>
            Aggregates only. The endpoint lists every holder, but this page never shows other people&apos;s addresses: the proxy
            removes them. The distribution uses the API&apos;s own rule that holders below <code className="font-mono">minBalance</code>{" "}
            count as inactive, one light call per threshold.
          </>
        }
        csv={{
          filename: `vault-depositor-distribution-${vault.slice(0, 6)}.csv`,
          columns: ["bucket", "holders", "balance"],
          rows: () => rows.map((r) => [r.label, r.count, r.balance.toFixed(asset.decimals)]),
        }}
      >
        {dd && agg ? (
          <div className="flex flex-col gap-5">
            <Facts
              items={[
                { label: "Holders", value: formatCount(total) },
                { label: "Active", value: formatCount(agg.activeDepositors), hint: `moved money in the last ${dd.idleThresholdDays} days` },
                { label: "Idle", value: formatCount(agg.idleDepositors), hint: "no activity since then" },
                { label: "Inactive", value: formatCount(agg.inactiveDepositors), hint: "no direct deposit, or below the minimum" },
                { label: "Top holder", value: formatPercent(share(1) * 100, 1), hint: "of all balances" },
                { label: "Top 10 holders", value: formatPercent(share(10) * 100, 1), hint: `top 100: ${formatPercent(share(100) * 100, 1)}` },
              ]}
            />
            <div>
              <h4 className="mb-2 text-[13px] font-semibold text-ink">Balance distribution</h4>
              {!ready ? (
                <p className="text-[13px] text-muted">Loading {THRESHOLDS.length} thresholds…</p>
              ) : (
                <ul className="grid grid-cols-[auto_minmax(3rem,1fr)_auto_auto] items-center gap-x-3 gap-y-2 text-[13px]">
                  <li className="contents text-[12px] text-muted" aria-hidden="true">
                    <span>Balance</span>
                    <span />
                    <span className="text-right">Holders</span>
                    <span className="text-right">Of balance</span>
                  </li>
                  {rows.map((r) => (
                    <li key={r.label} className="contents">
                      <span className="text-muted">{r.label}</span>
                      <span className="h-3 overflow-hidden rounded-full bg-sunken">
                        <span className="block h-full rounded-full" style={{ width: `${(r.count / maxCount) * 100}%`, background: SERIES[0] }} />
                      </span>
                      <span className="tabular text-right text-ink">{formatCount(r.count)}</span>
                      <span className="tabular text-right text-muted">
                        {totalBalance > 0 ? `${((r.balance / totalBalance) * 100).toFixed(1)}%` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}
      </DataBlock>
    </div>
  );
}

