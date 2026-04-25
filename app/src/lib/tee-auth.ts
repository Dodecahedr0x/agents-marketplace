/**
 * TEE access-control helpers from ephemeral-rollups-sdk.
 * Pass {@link DEVNET_TEE_RPC_URL} (or your rollup RPC base URL) as `rpcUrl` to `getAuthToken` / `verifyTeeIntegrity`.
 */
export const DEVNET_TEE_RPC_URL = "https://devnet-tee.magicblock.app";

export {
  getAuthToken,
  SESSION_DURATION,
  verifyTeeIntegrity,
  verifyTeeRpcIntegrity,
} from "@magicblock-labs/ephemeral-rollups-sdk";

export function isTeeTokenValid(token: { expiresAt: number }): boolean {
  return token.expiresAt > Date.now();
}
