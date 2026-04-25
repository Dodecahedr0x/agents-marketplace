"use client";

import type { WalletAdapter } from "@solana/wallet-adapter-base";
import { PhantomWalletAdapter } from "@solana/wallet-adapter-phantom";
import {
  ConnectionProvider,
  WalletProvider,
} from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { type ReactNode, useState } from "react";
import "@solana/wallet-adapter-react-ui/styles.css";

const DEVNET_RPC = "https://api.devnet.solana.com";

export function WalletProviderWrapper({ children }: { children: ReactNode }) {
  const [wallets] = useState<WalletAdapter[]>(() => [new PhantomWalletAdapter()]);

  return (
    <ConnectionProvider endpoint={DEVNET_RPC}>
      <WalletProvider
        wallets={wallets}
        autoConnect={false}
        localStorageKey="agents-marketplace:wallet-adapter"
      >
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
