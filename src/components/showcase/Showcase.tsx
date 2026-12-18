"use client";

import type { AssetFormat } from "@/lib/amount";
import { ActiveUsersBlock, ApyBlock, DepositorsBlock, FeesBlock, RiskBlock, SharePriceBlock, TvlFlowsBlock, VaultInfoBlock } from "./VaultBlocks";
import { DailySeriesBlock, EventsBlock, PerformanceBlock, PositionBlock } from "./UserBlocks";

/**
 * Everything the API returns about one vault and one user, block by block, each labelled
 * with the call that returns it. Blocks below the first screen load as they scroll in.
 */
export function Showcase({ vault, user, asset }: { vault: string; user: string | null; asset: AssetFormat }) {
  return (
    <section aria-labelledby="data-title" className="mx-auto w-full max-w-5xl px-4">
      <h2 id="data-title" className="font-display text-[24px] font-bold text-ink sm:text-[28px]">
        The data behind it
      </h2>
      <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted">
        What a data team gets from the API for this vault{user ? " and this user" : ""}. Each block names the call, shows
        the raw answer and copies a curl line; most export a CSV.
      </p>

      <h3 className="mt-8 mb-3 text-[13px] font-semibold text-muted">This user</h3>
      {user ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <PositionBlock vault={vault} user={user} asset={asset} />
          <PerformanceBlock vault={vault} user={user} asset={asset} />
          <DailySeriesBlock vault={vault} user={user} asset={asset} />
          <EventsBlock vault={vault} user={user} asset={asset} />
        </div>
      ) : (
        <p className="rounded-[24px] border border-dashed border-line px-5 py-6 text-[14px] text-muted">
          Add a user above to see their position, performance, daily series and events.
        </p>
      )}

      <h3 className="mt-10 mb-3 text-[13px] font-semibold text-muted">This vault</h3>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <VaultInfoBlock vault={vault} asset={asset} />
        <ApyBlock vault={vault} />
        <SharePriceBlock vault={vault} />
        <TvlFlowsBlock vault={vault} asset={asset} />
        <FeesBlock vault={vault} asset={asset} />
        <ActiveUsersBlock vault={vault} />
        <RiskBlock vault={vault} asset={asset} />
        <DepositorsBlock vault={vault} asset={asset} />
      </div>
    </section>
  );
}
