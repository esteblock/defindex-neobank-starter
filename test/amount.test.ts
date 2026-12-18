import { describe, expect, it } from "vitest";
import { assetFormat, currencyPrefix, formatAmount, formatMoney, fromStroops, splitMoney, toStroops } from "@/lib/amount";

const usd = assetFormat("USDC", 7);
const xlm = assetFormat("XLM", 7);

describe("amount", () => {
  it("converts stroops exactly", () => {
    expect(fromStroops("15006344630")).toBe("1500.634463");
    expect(fromStroops("-5")).toBe("-0.0000005");
    expect(fromStroops("0")).toBe("0");
    expect(toStroops("1,500.6344630")).toBe("15006344630");
    expect(toStroops("abc")).toBeNull();
  });

  it("picks a prefix only for fiat stablecoins", () => {
    expect(currencyPrefix("USDC")).toBe("$");
    expect(currencyPrefix("usdt")).toBe("$");
    expect(currencyPrefix("EURC")).toBe("€");
    expect(currencyPrefix("XLM")).toBe("");
    expect(currencyPrefix("AQUA")).toBe("");
  });

  it("formats money for both kinds", () => {
    expect(formatMoney("12345678901", usd)).toBe("$1,234.56");
    expect(formatMoney("12345678901", xlm)).toBe("1,234.56 XLM");
    expect(formatMoney("1000000", usd, { signed: true })).toBe("+$0.10");
    expect(formatAmount("1000", usd, true)).toBe("+<$0.01");
    expect(formatAmount("-1000", xlm)).toBe("-<0.01 XLM");
  });

  it("splits a balance into whole, cents and extra decimals", () => {
    expect(splitMoney("407074955707", 7, 7)).toEqual({ sign: "", whole: "40,707", fraction: "4955707" });
  });
});
