"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { ConnectWalletButton } from "~/components/ConnectWalletButton";
import { MintTestTokensButton } from "~/components/MintTestTokensButton";

export function WalletBar() {
  const { connected } = useWallet();

  return (
    <div className="flex items-center justify-end gap-2">
      {connected && <MintTestTokensButton />}
      <ConnectWalletButton />
    </div>
  );
}
