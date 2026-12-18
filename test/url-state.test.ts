import { describe, expect, it } from "vitest";
import { parseViewState, userAddressError, vaultAddressError, withViewParams } from "@/lib/url-state";
import { OTHER_VAULT, SMART_WALLET, USER, VAULT, corrupt } from "./addresses";

const q = (s: string) => new URLSearchParams(s);

describe("parseViewState", () => {
  it("is empty without parameters and without a default", () => {
    const s = parseViewState(q(""), null);
    expect(s.vault).toBeNull();
    expect(s.user).toBeNull();
    expect(s.vaultError).toBeNull();
    expect(s.userError).toBeNull();
  });

  it("reads vault and user", () => {
    const s = parseViewState(q(`vault=${VAULT}&user=${USER}`), null);
    expect(s.vault).toBe(VAULT);
    expect(s.vaultFrom).toBe("url");
    expect(s.user).toBe(USER);
  });

  it("trims and upper-cases what was pasted", () => {
    const s = parseViewState(q(`vault=%20${VAULT.toLowerCase()}%20&user=${USER.toLowerCase()}`), null);
    expect(s.vault).toBe(VAULT);
    expect(s.user).toBe(USER);
  });

  it("uses the default vault only when the URL has none", () => {
    expect(parseViewState(q(""), VAULT)).toMatchObject({ vault: VAULT, vaultFrom: "default" });
    expect(parseViewState(q(`vault=${OTHER_VAULT}`), VAULT)).toMatchObject({ vault: OTHER_VAULT, vaultFrom: "url" });
  });

  it("never replaces a bad vault in the URL with the default", () => {
    const s = parseViewState(q(`vault=${corrupt(VAULT)}`), OTHER_VAULT);
    expect(s.vault).toBeNull();
    expect(s.vaultError).toMatch(/checksum/);
  });

  it("ignores an invalid default", () => {
    expect(parseViewState(q(""), "not-a-vault").vault).toBeNull();
  });

  it("accepts a smart wallet as the user, not the vault itself", () => {
    expect(parseViewState(q(`vault=${VAULT}&user=${SMART_WALLET}`), null).user).toBe(SMART_WALLET);
    const s = parseViewState(q(`vault=${VAULT}&user=${VAULT}`), null);
    expect(s.user).toBeNull();
    expect(s.userError).toMatch(/vault itself/);
  });
});

describe("address errors", () => {
  it("explains a G address given as vault", () => {
    expect(vaultAddressError(USER)).toMatch(/starts with G/);
  });
  it("explains length and prefix", () => {
    expect(vaultAddressError("CABC")).toMatch(/56 characters; this one has 4/);
    expect(vaultAddressError("XYZ")).toMatch(/starts with C/);
    expect(userAddressError("XYZ")).toMatch(/starts with G/);
    expect(userAddressError("GABC")).toMatch(/56 characters/);
  });
  it("returns null for valid addresses", () => {
    expect(vaultAddressError(VAULT)).toBeNull();
    expect(userAddressError(USER)).toBeNull();
  });
});

describe("withViewParams", () => {
  it("sets, replaces and removes vault and user, keeping other params", () => {
    expect(withViewParams("dev=1", { vault: VAULT })).toBe(`?dev=1&vault=${VAULT}`);
    expect(withViewParams(`vault=${VAULT}&user=${USER}`, { user: null })).toBe(`?vault=${VAULT}`);
    expect(withViewParams(`vault=${VAULT}`, { vault: null })).toBe("");
    expect(withViewParams(`vault=${VAULT}&user=${USER}`, { vault: OTHER_VAULT })).toBe(
      `?vault=${OTHER_VAULT}&user=${USER}`,
    );
  });
});
