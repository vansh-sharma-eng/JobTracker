/**
 * CornerMesh component
 * Recreates the subtle dark geometric curved petal/mesh pattern from the design reference,
 * tinted with the website's dark obsidian and electric indigo palette.
 */
export default function CornerMesh({ position = "top-left" }) {
  const isTopLeft = position === "top-left";
  const idPrefix = isTopLeft ? "tl" : "br";

  return (
    <div
      aria-hidden="true"
      className={`absolute ${
        isTopLeft ? "-top-16 -left-16" : "-bottom-16 -right-16 rotate-180"
      } w-[360px] sm:w-[540px] h-[360px] sm:h-[540px] pointer-events-none select-none overflow-hidden opacity-50 z-0 transition-opacity duration-500`}
    >
      <svg
        viewBox="0 0 520 520"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
      >
        <defs>
          <linearGradient id={`mesh-g1-${idPrefix}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1e2238" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#10121d" stopOpacity="0.1" />
          </linearGradient>
          <linearGradient id={`mesh-g2-${idPrefix}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#252b45" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#0c0e17" stopOpacity="0.15" />
          </linearGradient>
          <linearGradient id={`mesh-g3-${idPrefix}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#31395b" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#090a0f" stopOpacity="0.05" />
          </linearGradient>
        </defs>

        {/* Row 1 - Corner Anchor */}
        <rect
          x="30"
          y="-80"
          width="160"
          height="160"
          rx="38"
          transform="rotate(45 30 -80)"
          fill={`url(#mesh-g3-${idPrefix})`}
          stroke="rgba(255,255,255,0.03)"
        />
        <rect
          x="145"
          y="-80"
          width="160"
          height="160"
          rx="38"
          transform="rotate(45 145 -80)"
          fill={`url(#mesh-g2-${idPrefix})`}
          stroke="rgba(255,255,255,0.03)"
        />

        {/* Row 2 - Mid Diagonal */}
        <rect
          x="-45"
          y="40"
          width="170"
          height="170"
          rx="42"
          transform="rotate(45 -45 40)"
          fill={`url(#mesh-g2-${idPrefix})`}
          stroke="rgba(255,255,255,0.03)"
        />
        <rect
          x="75"
          y="48"
          width="170"
          height="170"
          rx="42"
          transform="rotate(45 75 48)"
          fill={`url(#mesh-g1-${idPrefix})`}
          stroke="rgba(99,102,241,0.12)"
        />
        <rect
          x="195"
          y="48"
          width="170"
          height="170"
          rx="42"
          transform="rotate(45 195 48)"
          fill={`url(#mesh-g2-${idPrefix})`}
          stroke="rgba(255,255,255,0.03)"
        />

        {/* Row 3 - Outer Wave */}
        <rect
          x="-35"
          y="170"
          width="180"
          height="180"
          rx="44"
          transform="rotate(45 -35 170)"
          fill={`url(#mesh-g1-${idPrefix})`}
          stroke="rgba(255,255,255,0.03)"
        />
        <rect
          x="95"
          y="180"
          width="180"
          height="180"
          rx="44"
          transform="rotate(45 95 180)"
          fill={`url(#mesh-g2-${idPrefix})`}
          stroke="rgba(99,102,241,0.08)"
        />
        <rect
          x="225"
          y="180"
          width="180"
          height="180"
          rx="44"
          transform="rotate(45 225 180)"
          fill={`url(#mesh-g3-${idPrefix})`}
          stroke="rgba(255,255,255,0.02)"
        />

        {/* Row 4 - Soft Peripheral Fringe */}
        <rect
          x="25"
          y="305"
          width="190"
          height="190"
          rx="48"
          transform="rotate(45 25 305)"
          fill={`url(#mesh-g3-${idPrefix})`}
          stroke="rgba(255,255,255,0.02)"
        />
        <rect
          x="165"
          y="315"
          width="190"
          height="190"
          rx="48"
          transform="rotate(45 165 315)"
          fill={`url(#mesh-g2-${idPrefix})`}
          stroke="rgba(255,255,255,0.02)"
        />
      </svg>
    </div>
  );
}
