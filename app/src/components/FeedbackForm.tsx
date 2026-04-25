import { useState } from "react";

interface FeedbackFormProps {
  onSubmit: (score: number, comment: string) => Promise<void>;
}

export function FeedbackForm({ onSubmit }: FeedbackFormProps) {
  const [score, setScore] = useState(0);
  const [hoverScore, setHoverScore] = useState(0);
  const [comment, setComment] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (score === 0) return;
    setLoading(true);
    try {
      await onSubmit(score, comment);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="card space-y-4">
      <h3 className="font-display text-lg font-semibold text-primary-200/90">
        Leave Feedback
      </h3>
      <div>
        <label className="block text-sm text-gray-400 mb-2">Rating</label>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => setScore(star)}
              onMouseEnter={() => setHoverScore(star)}
              onMouseLeave={() => setHoverScore(0)}
              className={`text-2xl transition-all duration-200 ease-out will-change-transform ${
                star <= (hoverScore || score)
                  ? "text-accent-500 scale-110 drop-shadow-[0_0_12px_rgba(245,160,20,0.45)]"
                  : "text-gray-700 hover:text-primary-200/50 hover:scale-105"
              }`}
            >
              ★
            </button>
          ))}
        </div>
      </div>
      <div>
        <label className="block text-sm text-gray-400 mb-1">
          Comment (optional)
        </label>
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={3}
          className="input w-full resize-none"
          placeholder="How was the service?"
        />
      </div>
      <button
        type="submit"
        disabled={loading || score === 0}
        className="btn-primary w-full"
      >
        {loading ? "Submitting..." : "Submit Feedback"}
      </button>
    </form>
  );
}
