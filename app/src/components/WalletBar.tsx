"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { ConnectWalletButton } from "~/components/ConnectWalletButton";
import { MintTestTokensButton } from "~/components/MintTestTokensButton";
import { UsdcBalanceBadge } from "~/components/UsdcBalanceBadge";

export function WalletBar() {
  const { connected, publicKey } = useWallet();

  return (
    <div className="flex items-center justify-end gap-2">
      {connected && publicKey && <UsdcBalanceBadge />}
      {connected && <MintTestTokensButton />}
      <ConnectWalletButton />
    </div>
  );
}
