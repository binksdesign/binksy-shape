interface BrandMarkProps {
  className?: string;
}

/** Sharp editorial-brutalist geometric square-grid mark for BINKSY SHAPE */
export function BrandMark({ className = 'w-6 h-6' }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="32" height="32" fill="#111111" />
      <rect x="0.75" y="0.75" width="30.5" height="30.5" stroke="#2E2E34" strokeWidth="1.5" />
      <rect x="4" y="4" width="10" height="10" fill="#EA581D" />
      <rect x="18" y="4" width="10" height="10" stroke="#F4F4F0" strokeWidth="2" />
      <rect x="4" y="18" width="10" height="10" stroke="#F4F4F0" strokeWidth="2" />
      <rect x="18" y="18" width="10" height="10" fill="#F4F4F0" />
    </svg>
  );
}
