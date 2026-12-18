/**
 * Stellar StrKey checks without the Stellar SDK, so the browser and the server validate
 * addresses with the same few lines.
 *
 * A StrKey is base32 (RFC 4648, no padding) of: one version byte, a 32-byte payload and a
 * CRC16-XModem checksum of those 33 bytes, little-endian. 56 characters in total.
 * Version bytes: account (G) 6 << 3, contract (C) 2 << 3.
 */

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export const VERSION_ACCOUNT = 6 << 3;
export const VERSION_CONTRACT = 2 << 3;

function crc16xmodem(bytes: Uint8Array): number {
  let crc = 0;
  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

function base32Decode(input: string): Uint8Array | null {
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of input) {
    const idx = ALPHABET.indexOf(ch);
    if (idx === -1) return null;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  // 56 characters carry 280 bits = 35 bytes exactly; leftover bits must be zero.
  if (bits > 0 && (value & ((1 << bits) - 1)) !== 0) return null;
  return Uint8Array.from(out);
}

function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

function isValid(address: unknown, version: number): boolean {
  if (typeof address !== "string" || address.length !== 56) return false;
  const bytes = base32Decode(address);
  if (!bytes || bytes.length !== 35 || bytes[0] !== version) return false;
  const expected = crc16xmodem(bytes.subarray(0, 33));
  const actual = bytes[33] | (bytes[34] << 8);
  return expected === actual;
}

/** A classic Stellar account, "G...". */
export function isAccountAddress(address: unknown): boolean {
  return isValid(address, VERSION_ACCOUNT);
}

/** A Soroban contract, "C..." (a vault, or a smart wallet). */
export function isContractAddress(address: unknown): boolean {
  return isValid(address, VERSION_CONTRACT);
}

/** A user the API can report on: a G account or a C smart-wallet contract. */
export function isUserAddress(address: unknown): boolean {
  return isAccountAddress(address) || isContractAddress(address);
}

/** Builds a StrKey from a version byte and a 32-byte payload. Used by the tests. */
export function encodeStrKey(version: number, payload: Uint8Array): string {
  if (payload.length !== 32) throw new Error("payload must be 32 bytes");
  const body = new Uint8Array(35);
  body[0] = version;
  body.set(payload, 1);
  const crc = crc16xmodem(body.subarray(0, 33));
  body[33] = crc & 0xff;
  body[34] = crc >> 8;
  return base32Encode(body);
}
