import { VERSION_ACCOUNT, VERSION_CONTRACT, encodeStrKey } from "@/lib/strkey";

/** Deterministic, valid test addresses: no real vault or user. */
function payload(seed: number): Uint8Array {
  return Uint8Array.from({ length: 32 }, (_, i) => (seed * 31 + i * 7) & 0xff);
}

export const VAULT = encodeStrKey(VERSION_CONTRACT, payload(1));
export const OTHER_VAULT = encodeStrKey(VERSION_CONTRACT, payload(2));
export const USER = encodeStrKey(VERSION_ACCOUNT, payload(3));
export const SMART_WALLET = encodeStrKey(VERSION_CONTRACT, payload(4));

/** Same length and alphabet, broken checksum. */
export function corrupt(address: string): string {
  const i = 20;
  const swap = address[i] === "A" ? "B" : "A";
  return address.slice(0, i) + swap + address.slice(i + 1);
}
