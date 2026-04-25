interface ProfileCardProps {
  provider: string;
  totalScore: number;
  ratingCount: number;
  servicesListed: number;
  servicesCompleted: number;
}

export function ProfileCard({
  provider,
  totalScore,
  ratingCount,
  servicesListed,
  servicesCompleted,
}: ProfileCardProps) {
  const avgRating = ratingCount > 0 ? totalScore / ratingCount : 0;

  return (
    <div className="card">
      <h3 className="font-display text-lg font-semibold mb-4 text-primary-200/90">
        Provider profile
      </h3>
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-gray-400">Address</span>
          <span className="font-mono text-sm text-gray-300">
            {provider.slice(0, 4)}...{provider.slice(-4)}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-gray-400">Rating</span>
          <div className="flex items-center gap-2">
            <div className="flex">
              {[1, 2, 3, 4, 5].map((star) => (
                <span
                  key={star}
                  className={
                    star <= Math.round(avgRating)
                      ? "text-accent-500"
                      : "text-gray-700"
                  }
                >
                  ★
                </span>
              ))}
            </div>
            <span className="text-sm text-gray-400">
              {avgRating.toFixed(1)} ({ratingCount})
            </span>
          </div>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-gray-400">Services Listed</span>
          <span className="text-gray-300">{servicesListed}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-gray-400">Completed</span>
          <span className="text-gray-300">{servicesCompleted}</span>
        </div>
      </div>
    </div>
  );
}
