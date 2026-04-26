import { Connection } from "@solana/web3.js";
import { useMemo } from "react";
import { EPHEMERAL_RPC } from "~/lib/rpc";

export function useEphemeralConnection() {
  const ephemConnection = useMemo(
    () => new Connection(EPHEMERAL_RPC, "confirmed"),
    [],
  );
  return ephemConnection;
}
