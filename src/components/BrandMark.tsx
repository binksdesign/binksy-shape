interface BrandMarkProps {
  className?: string;
  monochrome?: boolean;
}

/**
 * Binksy Shape official geometric S mark.
 * Built with 180° rotational symmetry from two tangent circular loops (R=65, r=19, constant 46u ribbon)
 * and four strictly parallel 60° architectural cuts.
 */
export function BrandMark({ className = 'w-6 h-6', monochrome = false }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 256 256"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        fill={monochrome ? 'currentColor' : '#EA581D'}
        d="M 218 21 L 191.5 67 L 102 67 A 19 19 0 0 0 102 105 L 129.5 105 L 103 151 L 102 151 A 65 65 0 0 1 102 21 Z"
      />
      <path
        fill="currentColor"
        d="M 38 235 L 64.5 189 L 154 189 A 19 19 0 0 0 154 151 L 126.5 151 L 153 105 L 154 105 A 65 65 0 0 1 154 235 Z"
      />
    </svg>
  );
}
