"use client";

import "~/lib/bufferPolyfill";
import type { ReactNode } from "react";
import { WalletProviderWrapper } from "~/components/WalletProvider";

export function Providers({ children }: { children: ReactNode }) {
  return <WalletProviderWrapper>{children}</WalletProviderWrapper>;
}
