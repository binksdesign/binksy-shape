interface BrandMarkProps {
  className?: string;
  monochrome?: boolean;
}

/**
 * Official Binksy Shape mark — crafted directly inside Binksy Shape on an isometric grid.
 * Unified into a single seamless vector contour so zero subpixel seams appear at any scale.
 */
export const BINKSY_MARK_PATH =
  'M 500 125.6 L 608.08 188 L 391.92 312.8 L 500 375.2 L 716.16 250.4 L 824.24 312.8 L 824.24 687.2 L 500 874.4 L 175.76 687.2 L 175.76 437.6 L 283.84 500 L 283.84 624.8 L 500 749.6 L 716.16 624.8 L 716.16 375.2 L 500 500 L 175.76 312.8 Z';

export function BrandMark({ className = 'w-6 h-6', monochrome = false }: BrandMarkProps) {
  return (
    <svg
      viewBox="100 100 800 800"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        fill={monochrome ? 'currentColor' : '#EA581D'}
        fillRule="evenodd"
        d={BINKSY_MARK_PATH}
      />
    </svg>
  );
}
