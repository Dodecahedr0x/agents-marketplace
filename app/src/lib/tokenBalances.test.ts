import { describe, expect, it } from "vitest";
import { AccountLayout, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { Keypair, PublicKey } from "@solana/web3.js";
import {
  formatTokenAmount,
  getEphemeralTokenBalanceAddress,
  readSplTokenBalance,
} from "~/lib/tokenBalances";

const mint = new PublicKey("68k6GHB2Hno7kqtpH5xfSkvNQxx1eYDboe6Md49NLNPV");
const owner = Keypair.generate().publicKey;

function connectionReturning(data: Buffer | null) {
  return {
    getAccountInfo: async () =>
      data == null
        ? null
        : {
            data,
            executable: false,
            lamports: 0,
            owner: TOKEN_PROGRAM_ID,
          },
  };
}

function splTokenAccountData(amount: bigint) {
  const data = Buffer.alloc(AccountLayout.span);
  AccountLayout.encode(
    {
      mint,
      owner,
      amount,
      delegateOption: 0,
      delegate: PublicKey.default,
      state: 1,
      isNativeOption: 0,
      isNative: BigInt(0),
      delegatedAmount: BigInt(0),
      closeAuthorityOption: 0,
      closeAuthority: PublicKey.default,
    },
    data,
  );
  return data;
}

function ephemeralTokenAccountData(amount: bigint) {
  const data = Buffer.alloc(72);
  data.set(owner.toBytes(), 0);
  data.set(mint.toBytes(), 32);
  data.writeBigUInt64LE(amount, 64);
  return data;
}

describe("token balance helpers", () => {
  it("reads a devnet SPL token account amount", async () => {
    await expect(
      readSplTokenBalance(
        connectionReturning(splTokenAccountData(BigInt(1_500_000))),
        owner,
        mint,
      ),
    ).resolves.toBe(BigInt(1_500_000));
  });

  it("formats raw 6-decimal token amounts", () => {
    expect(formatTokenAmount(BigInt(1_234_567), 6)).toBe("1.23");
  });
});
