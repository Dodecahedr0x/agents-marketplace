"use client";

import { AnchorProvider } from "@coral-xyz/anchor";
import { PublicKey, Transaction } from "@solana/web3.js";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  useAnchorWallet,
  useConnection,
  useWallet,
} from "@solana/wallet-adapter-react";
import { Navbar } from "~/components/Navbar";
import { ProfileCard } from "~/components/ProfileCard";
import { fetchProviderProfile } from "~/lib/fetchListings";
import { ensureProviderProfile, getProgram } from "~/lib/marketplaceActions";

interface ProfilePageContentProps {
  providerAddress?: string;
}

export function ProfilePageContent({ providerAddress }: ProfilePageContentProps) {
  const { connection } = useConnection();
  const { connected, publicKey } = useWallet();
  const wallet = useAnchorWallet();
  const viewedProvider = useMemo(() => {
    if (providerAddress) {
      try {
        return new PublicKey(providerAddress);
      } catch {
        return null;
      }
    }
    return publicKey ?? null;
  }, [providerAddress, publicKey]);
  const isViewingConnectedWallet =
    !!publicKey && !!viewedProvider && publicKey.equals(viewedProvider);
  const requiresWallet = !providerAddress;
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [profile, setProfile] = useState<{
    totalScore: number;
    ratingCount: number;
    servicesCompleted: number;
  } | null>(null);
  const [refetchId, setRefetchId] = useState(0);

  const load = useCallback(async () => {
    if (!viewedProvider) {
      setLoading(false);
      setProfile(null);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const p = await fetchProviderProfile(connection, viewedProvider);
      if (p) {
        setProfile({
          totalScore: p.totalScore.toNumber(),
          ratingCount: p.ratingCount,
          servicesCompleted: p.servicesCompleted,
        });
      } else {
        setProfile(null);
      }
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Failed to load profile");
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, [connection, viewedProvider]);

  useEffect(() => {
    if (requiresWallet && (!connected || !publicKey)) {
      return;
    }
    queueMicrotask(() => {
      void load();
    });
  }, [connected, publicKey, load, refetchId, requiresWallet]);

  const handleCreateProfile = async () => {
    if (!publicKey || !wallet) return;
    setCreating(true);
    setCreateError(null);
    try {
      const program = getProgram(connection, wallet);
      const ixs = await ensureProviderProfile(program, publicKey, publicKey);
      if (ixs.length > 0) {
        const anchorProvider = program.provider as AnchorProvider;
        await anchorProvider.sendAndConfirm(
          new Transaction().add(...ixs),
          [],
        );
      }
      setRefetchId((n) => n + 1);
    } catch (e) {
      setCreateError(
        e instanceof Error ? e.message : "Failed to create profile",
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen">
      <Navbar />
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <h1 className="page-title mb-2">Provider Profile</h1>
        <p className="text-lead max-w-2xl mb-8">
          On-chain reputation for this service provider
        </p>

        {requiresWallet && !connected ? (
          <div className="card text-center py-16">
            <p className="text-gray-400 text-lg mb-2">Wallet not connected</p>
            <p className="text-gray-500 text-sm">
              Connect your wallet to view or create your profile
            </p>
          </div>
        ) : providerAddress && !viewedProvider ? (
          <div className="card text-center py-16">
            <h2 className="text-xl font-semibold mb-2">Invalid Provider</h2>
            <p className="text-gray-400 max-w-md mx-auto">
              This profile URL does not contain a valid provider address.
            </p>
          </div>
        ) : loading ? (
          <div className="card text-center py-16 text-gray-500">
            Loading profile...
          </div>
        ) : loadError ? (
          <div className="card text-center py-16 space-y-3">
            <p className="text-gray-400">Couldn&apos;t load profile</p>
            <p className="text-gray-600 text-sm font-mono break-all max-w-md mx-auto">
              {loadError}
            </p>
            <button
              type="button"
              onClick={() => setRefetchId((n) => n + 1)}
              className="btn-secondary"
            >
              Retry
            </button>
          </div>
        ) : profile && viewedProvider ? (
          <ProfileCard
            provider={viewedProvider.toBase58()}
            totalScore={profile.totalScore}
            ratingCount={profile.ratingCount}
            servicesCompleted={profile.servicesCompleted}
          />
        ) : (
          <div className="card text-center py-16">
            <h2 className="text-xl font-semibold mb-2">No Profile Found</h2>
            <p className="text-gray-400 mb-6 max-w-md mx-auto">
              {isViewingConnectedWallet
                ? "Create an on-chain provider profile to collect feedback and build your reputation."
                : "This provider has not created a profile yet."}
            </p>
            {isViewingConnectedWallet ? (
              <>
                {createError ? (
                  <p className="text-red-400 text-sm mb-4 max-w-md mx-auto">
                    {createError}
                  </p>
                ) : null}
                <button
                  onClick={handleCreateProfile}
                  disabled={creating}
                  className="btn-primary"
                >
                  {creating ? "Creating Profile..." : "Create Provider Profile"}
                </button>
              </>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
