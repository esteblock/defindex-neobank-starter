import { describe, expect, it } from "vitest";
import { decideProxy, redactDepositors } from "@/lib/defindex/allowlist";
import { USER, VAULT, corrupt } from "./addresses";

const seg = (path: string) => path.split("/");
const q = (s = "") => new URLSearchParams(s);

describe("decideProxy", () => {
  it("allows every read the page uses and forces network=mainnet", () => {
    const reads: [string, string][] = [
      [`vault/${VAULT}`, ""],
      [`vault/${VAULT}/apy`, ""],
      [`vault/${VAULT}/history`, "period=all&interval=daily"],
      [`vault/${VAULT}/fees/history`, "period=90d&interval=daily"],
      [`vault/${VAULT}/fees/status`, ""],
      [`vault/${VAULT}/risk`, ""],
      [`vault/${VAULT}/active-users`, "period=90d&interval=daily"],
      [`vault/${VAULT}/depositors`, "limit=1&minBalance=1000000000"],
      [`vault/${VAULT}/balance`, `from=${USER}`],
      [`account/${USER}/vault/${VAULT}`, "interval=daily&includeEvents=true"],
      [`account/${USER}/vault/${VAULT}/events`, "limit=10&offset=0&eventType=deposit"],
    ];
    for (const [path, query] of reads) {
      const d = decideProxy("GET", seg(path), q(query));
      expect(d.ok, path).toBe(true);
      if (d.ok) expect(d.query.get("network")).toBe("mainnet");
    }
  });

  it("refuses anything but GET", () => {
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
      const d = decideProxy(method, seg(`vault/${VAULT}/deposit`), q());
      expect(d).toMatchObject({ ok: false, status: 405 });
    }
    expect(decideProxy("POST", seg("send"), q())).toMatchObject({ ok: false, status: 405 });
  });

  it("refuses routes outside the list, including builders and admin routes", () => {
    for (const path of [
      `vault/${VAULT}/deposit`,
      `vault/${VAULT}/withdraw`,
      `vault/${VAULT}/report`,
      `vault/${VAULT}/get/manager`,
      "send",
      "vault/discover",
      "api-keys",
      "health",
      `vault/${VAULT}/../../users`,
    ]) {
      expect(decideProxy("GET", seg(path), q())).toMatchObject({ ok: false, status: 404 });
    }
  });

  it("checks the addresses in the path", () => {
    expect(decideProxy("GET", seg(`vault/${corrupt(VAULT)}/apy`), q())).toMatchObject({ status: 400, code: "INVALID_VAULT" });
    expect(decideProxy("GET", seg(`account/${corrupt(USER)}/vault/${VAULT}`), q())).toMatchObject({
      status: 400,
      code: "INVALID_USER",
    });
    expect(decideProxy("GET", seg(`vault/${VAULT}/balance`), q(`from=${corrupt(USER)}`))).toMatchObject({
      status: 400,
      code: "INVALID_PARAM",
    });
  });

  it("refuses unknown, repeated and out-of-range parameters", () => {
    expect(decideProxy("GET", seg(`vault/${VAULT}/apy`), q("fresh=1"))).toMatchObject({ code: "PARAM_NOT_ALLOWED" });
    expect(decideProxy("GET", seg(`vault/${VAULT}/depositors`), q("limit=500"))).toMatchObject({ code: "INVALID_PARAM" });
    expect(decideProxy("GET", seg(`vault/${VAULT}/depositors`), q("limit=1&limit=2"))).toMatchObject({
      code: "PARAM_REPEATED",
    });
    expect(decideProxy("GET", seg(`account/${USER}/vault/${VAULT}/events`), q("limit=201"))).toMatchObject({
      code: "INVALID_PARAM",
    });
    expect(decideProxy("GET", seg(`vault/${VAULT}/balance`), q())).toMatchObject({ code: "PARAM_REQUIRED" });
  });

  it("overrides any network the caller sends", () => {
    const d = decideProxy("GET", seg(`vault/${VAULT}/apy`), q("network=testnet"));
    expect(d.ok && d.query.toString()).toBe("network=mainnet");
  });

  it("marks per-user reads as not shared", () => {
    const shared = decideProxy("GET", seg(`vault/${VAULT}/apy`), q());
    const own = decideProxy("GET", seg(`account/${USER}/vault/${VAULT}`), q());
    expect(shared.ok && shared.shared).toBe(true);
    expect(own.ok && own.shared).toBe(false);
  });
});

describe("redactDepositors", () => {
  it("blanks wallet addresses and keeps the numbers", () => {
    const body = JSON.stringify({
      total: 2,
      depositors: [
        { walletAddress: USER, estimatedValue: "10" },
        { walletAddress: USER, estimatedValue: "20" },
      ],
      aggregates: { activeDepositors: 2 },
    });
    const out = JSON.parse(redactDepositors(body));
    expect(out.depositors.map((d: { walletAddress: unknown }) => d.walletAddress)).toEqual([null, null]);
    expect(out.depositors[1].estimatedValue).toBe("20");
    expect(out.aggregates.activeDepositors).toBe(2);
    expect(redactDepositors("not json")).toBe("not json");
  });
});
