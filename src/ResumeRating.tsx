import { Star } from 'lucide-react';

export function ResumeRating({ value }: { value: number }) {
  const rating = Math.max(1, value / 10);
  return <span className="resume-rating" role="img" aria-label={`${rating.toFixed(1)} out of 10 stars`}>
    <span className="rating-stars" aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => <Star key={i} size={14} />)}
      <span className="rating-fill" style={{ width: `${rating * 10}%` }}>
        {Array.from({ length: 10 }, (_, i) => <Star key={i} size={14} fill="currentColor" />)}
      </span>
    </span>
    <strong aria-hidden="true">{rating.toFixed(1)} / 10</strong>
  </span>;
}
