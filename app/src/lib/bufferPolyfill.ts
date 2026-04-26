import { Buffer as BufferNpm } from "buffer";

declare global {
  interface Uint8Array {
    writeBigUInt64LE?(value: bigint, offset?: number): number;
    readBigUInt64LE?(offset?: number): bigint;
    writeUInt32LE?(value: number, offset?: number): number;
    readUInt32LE?(offset?: number): number;
  }
}

/**
 * Next/Turbopack may provide an incomplete `Buffer` in the **browser** (missing
 * `writeBigUInt64LE`, etc.); the SDK uses that when building SPL instructions.
 *
 * Do **not** replace `Buffer` in Node: server code (e.g. RSC) imports
 * `~/lib/ephemeralRollupSdk` via `rpc.ts`; the npm `buffer` object is not
 * identical to the native `Buffer` and can break `http` / response piping
 * ("val must be string, number or Buffer").
 */
if (typeof globalThis !== "undefined" && typeof window !== "undefined") {
  (globalThis as { Buffer: typeof BufferNpm }).Buffer = BufferNpm;

  const viewFor = (bytes: Uint8Array) =>
    new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // Some Turbopack paths still hand the SDK a Uint8Array-like Buffer. Add the
  // small subset of Buffer's LE numeric API used by the SDK instruction builders.
  Uint8Array.prototype.writeBigUInt64LE ??= function writeBigUInt64LE(
    value: bigint,
    offset = 0,
  ) {
    viewFor(this).setBigUint64(offset, value, true);
    return offset + 8;
  };
  Uint8Array.prototype.readBigUInt64LE ??= function readBigUInt64LE(offset = 0) {
    return viewFor(this).getBigUint64(offset, true);
  };
  Uint8Array.prototype.writeUInt32LE ??= function writeUInt32LE(
    value: number,
    offset = 0,
  ) {
    viewFor(this).setUint32(offset, value, true);
    return offset + 4;
  };
  Uint8Array.prototype.readUInt32LE ??= function readUInt32LE(offset = 0) {
    return viewFor(this).getUint32(offset, true);
  };
}
