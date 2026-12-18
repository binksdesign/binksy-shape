interface BrandMarkProps {
  className?: string;
}

/** Minimal geometric 4-cell modular mark inspired by calm Swiss/Nordic icon design */
export function BrandMark({ className = 'w-6 h-6' }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="8" cy="8" r="5" fill="#EA581D" />
      <rect x="15" y="3" width="10" height="10" rx="5" fill="currentColor" fillOpacity="0.22" />
      <rect x="3" y="15" width="10" height="10" rx="3.2" fill="currentColor" fillOpacity="0.22" />
      <rect x="15" y="15" width="10" height="10" rx="3.2" fill="currentColor" />
    </svg>
  );
}
