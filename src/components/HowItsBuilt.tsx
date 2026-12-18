import { ENDPOINTS } from "@/lib/defindex/endpoints";

/** Every call the page makes, what it sends and what it feeds, in plain words. */
export function HowItsBuilt() {
  return (
    <section aria-labelledby="how-title" className="mx-auto w-full max-w-5xl px-4">
      <h2 id="how-title" className="font-display text-[24px] font-bold text-ink sm:text-[28px]">
        How this is built
      </h2>
      <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted">
        The page calls the DeFindex API through its own server route, which adds the API key and lets through only these
        read-only calls, always on mainnet. Turn on dev mode (link at the bottom) and hover any number above to see the exact
        field and formula behind it.
      </p>
      <div className="mt-5 overflow-hidden rounded-[24px] border border-line bg-surface">
        <ul className="divide-y divide-line">
          {ENDPOINTS.map((e) => (
            <li key={e.route} className="grid gap-1.5 px-4 py-3.5 sm:grid-cols-[minmax(0,22rem)_1fr] sm:gap-6 sm:px-5">
              <div className="min-w-0">
                <div className="font-mono text-[12.5px] break-all text-ink">
                  <span className="font-medium text-primary">{e.method}</span> {e.path}
                </div>
                <div className="mt-0.5 font-mono text-[11.5px] break-all text-muted">{e.params}</div>
              </div>
              <p className="text-[14px] leading-relaxed text-ink">{e.feeds}</p>
            </li>
          ))}
          <li className="grid gap-1.5 px-4 py-3.5 sm:grid-cols-[minmax(0,22rem)_1fr] sm:gap-6 sm:px-5">
            <div className="min-w-0">
              <div className="font-mono text-[12.5px] break-all text-ink">
                <span className="font-medium text-primary">GET</span> horizon.stellar.org/accounts/{"{user}"}
              </div>
              <div className="mt-0.5 font-mono text-[11.5px] text-muted">Stellar Horizon, not DeFindex</div>
            </div>
            <p className="text-[14px] leading-relaxed text-ink">
              The asset still sitting in the user&apos;s wallet, for the idle vs invested split. Called from the browser, no key.
            </p>
          </li>
        </ul>
      </div>
      <p className="mt-3 text-[13px] text-muted">
        Computed in the browser: the live tick between balance refreshes, period totals and weekly or monthly bars from the
        daily points, and the projection.
      </p>
    </section>
  );
}
