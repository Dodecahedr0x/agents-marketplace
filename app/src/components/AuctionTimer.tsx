import { useEffect, useState } from "react";

interface AuctionTimerProps {
  endTime: number;
}

export function AuctionTimer({ endTime }: AuctionTimerProps) {
  const [timeLeft, setTimeLeft] = useState("");
  const [isExpired, setIsExpired] = useState(false);

  useEffect(() => {
    const update = () => {
      const now = Math.floor(Date.now() / 1000);
      const diff = endTime - now;
      if (diff <= 0) {
        setTimeLeft("Ended");
        setIsExpired(true);
        return;
      }
      const hours = Math.floor(diff / 3600);
      const minutes = Math.floor((diff % 3600) / 60);
      const seconds = diff % 60;
      setTimeLeft(
        `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`
      );
    };

    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [endTime]);

  return (
    <div
      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg font-mono text-sm border transition-all duration-300 ${
        isExpired
          ? "bg-gray-800/60 text-gray-500 border-gray-800"
          : "bg-primary-950/50 text-primary-200 border-primary-700/40 shadow-[0_0_20px_-6px_rgba(245,120,20,0.4)]"
      }`}
    >
      {!isExpired && <span className="live-dot" />}
      <span className="tabular-nums tracking-tight">{timeLeft}</span>
    </div>
  );
}
