import { describe, expect, it } from "vitest";
import { isAccountAddress, isContractAddress, isUserAddress } from "@/lib/strkey";
import { SMART_WALLET, USER, VAULT, corrupt } from "./addresses";

describe("strkey", () => {
  it("accepts well-known public addresses", () => {
    // The USDC issuer account and the native XLM asset contract on mainnet.
    expect(isAccountAddress("GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN")).toBe(true);
    expect(isContractAddress("CAS3J7GYLGXMF6TDJBBYYSE3HQ6BBSMLNUQ34T6TZMYMW2EVH34XOWMA")).toBe(true);
  });

  it("tells accounts and contracts apart", () => {
    expect(isAccountAddress(USER)).toBe(true);
    expect(isContractAddress(USER)).toBe(false);
    expect(isContractAddress(VAULT)).toBe(true);
    expect(isAccountAddress(VAULT)).toBe(false);
    expect(isUserAddress(USER)).toBe(true);
    expect(isUserAddress(SMART_WALLET)).toBe(true);
  });

  it("rejects a bad checksum, a wrong length and junk", () => {
    expect(isContractAddress(corrupt(VAULT))).toBe(false);
    expect(isAccountAddress(corrupt(USER))).toBe(false);
    expect(isContractAddress(VAULT.slice(0, 55))).toBe(false);
    expect(isContractAddress(`${VAULT}A`)).toBe(false);
    expect(isContractAddress(VAULT.toLowerCase())).toBe(false);
    expect(isUserAddress("")).toBe(false);
    expect(isUserAddress(null)).toBe(false);
    expect(isUserAddress("G" + "1".repeat(55))).toBe(false);
  });
});
