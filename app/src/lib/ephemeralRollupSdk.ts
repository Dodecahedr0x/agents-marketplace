/**
 * The SDK builds SPL instructions with `Buffer.alloc` + `writeBigUInt64LE`. The
 * browser bundle must run `bufferPolyfill` before this package body evaluates
 * (static import from `@magicblock-labs/ephemeral-rollups-sdk` can otherwise
 * see an incomplete `Buffer` under Turbopack). Import from this file only, not
 * from the package directly, except here.
 */
import "./bufferPolyfill";
export * from "@magicblock-labs/ephemeral-rollups-sdk";
