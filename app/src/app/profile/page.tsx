"use client";

import { useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { Navbar } from "~/components/Navbar";
import { ProfileCard } from "~/components/ProfileCard";

export default function ProfilePage() {
  const { connected, publicKey } = useWallet();
  const [hasProfile, setHasProfile] = useState(false);
  const [creating, setCreating] = useState(false);

  const handleCreateProfile = async () => {
    if (!publicKey) return;
    setCreating(true);
    try {
      console.log("Creating provider profile for:", publicKey.toBase58());
      await new Promise((r) => setTimeout(r, 1500));
      setHasProfile(true);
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
          Your on-chain reputation as a service provider
        </p>

        {!connected ? (
          <div className="card text-center py-16">
            <p className="text-gray-400 text-lg mb-2">Wallet not connected</p>
            <p className="text-gray-500 text-sm">
              Connect your wallet to view or create your profile
            </p>
          </div>
        ) : hasProfile ? (
          <div className="space-y-6">
            <ProfileCard
              provider={publicKey!.toBase58()}
              totalScore={21}
              ratingCount={5}
              servicesListed={8}
              servicesCompleted={6}
            />

            <div className="card">
              <h3 className="font-display text-lg font-semibold mb-4 text-primary-200/90">
                Recent reviews
              </h3>
              <div className="space-y-4">
                {[
                  {
                    buyer: "Abc1...xY9z",
                    score: 5,
                    comment: "Excellent work, delivered ahead of schedule!",
                  },
                  {
                    buyer: "Def2...wV8q",
                    score: 4,
                    comment: "Good quality, minor delays but solid result.",
                  },
                  {
                    buyer: "Ghi3...uT7p",
                    score: 5,
                    comment:
                      "Best AI agent setup I've seen. Highly recommended.",
                  },
                ].map((review, i) => (
                  <div
                    key={i}
                    className="border-b border-gray-800 last:border-0 pb-4 last:pb-0"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono text-xs text-gray-500">
                        {review.buyer}
                      </span>
                      <div className="flex">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <span
                            key={star}
                            className={
                              star <= review.score
                                ? "text-accent-500 text-sm"
                                : "text-gray-700 text-sm"
                            }
                          >
                            ★
                          </span>
                        ))}
                      </div>
                    </div>
                    <p className="text-sm text-gray-300">{review.comment}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="card text-center py-16">
            <h2 className="text-xl font-semibold mb-2">No Profile Found</h2>
            <p className="text-gray-400 mb-6 max-w-md mx-auto">
              Create an on-chain provider profile to start listing services and
              building your reputation.
            </p>
            <button
              onClick={handleCreateProfile}
              disabled={creating}
              className="btn-primary"
            >
              {creating ? "Creating Profile..." : "Create Provider Profile"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
