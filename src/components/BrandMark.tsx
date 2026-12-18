interface BrandMarkProps {
  className?: string;
}

/** Single geometric symmetrical S brand mark for BINKSY SHAPE */
export function BrandMark({ className = 'w-7 h-7' }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="64" height="64" rx="14" fill="currentColor" className="text-[var(--ink)]" />
      <path
        d="M44 16H25C19.477 16 15 20.477 15 26C15 31.523 19.477 36 25 36H39C40.657 36 42 37.343 42 39C42 40.657 40.657 42 39 42H20L15 48H39C44.523 48 49 43.523 49 38C49 32.477 44.523 28 39 28H25C23.343 28 22 26.657 22 25C22 23.343 23.343 22 25 22H44L49 16H44Z"
        fill="#EA581D"
      />
    </svg>
  );
}
