export type CylinderSize = "5" | "14.2" | "19" | "47.5";

const SHAPES: Record<CylinderSize, { scale: number; width: number; domestic: boolean }> = {
  "5": { scale: 0.6, width: 42, domestic: true },
  "14.2": { scale: 0.74, width: 46, domestic: true },
  "19": { scale: 0.9, width: 46, domestic: false },
  "47.5": { scale: 1.12, width: 40, domestic: false },
};

// Red for home cylinders and blue for commercial ones, as they look in a
// godown. These are drawing colours, so they don't follow the theme.
const RED = { body: "#d6402f", shade: "#9c2418", shine: "#f0776a" };
const BLUE = { body: "#3159d4", shade: "#1c3791", shine: "#7d98f0" };

export function Cylinder({ size, className }: { size: CylinderSize; className?: string }) {
  const { scale, width: w, domestic } = SHAPES[size];
  const h = 78 * scale;
  const top = 96 - h;
  const color = domestic ? RED : BLUE;

  return (
    <svg viewBox="0 -5 60 109" preserveAspectRatio="xMidYMax meet" aria-hidden className={className}>
      <ellipse cx="30" cy="100" rx={w / 2 + 3} ry="3.5" fill="#0003" />
      <path
        d={`M${30 - w / 4} ${top}v-11h${w / 2}v11`}
        fill="none"
        stroke={color.shade}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <rect x="27" y={top - 8} width="6" height="9" fill="#c9a24a" />
      <rect x={30 - w / 2 + 5} y="94" width={w - 10} height="6" fill={color.shade} />
      <rect x={30 - w / 2} y={top} width={w} height={h} rx={w * 0.36} fill={color.body} />
      <path
        d={`M${30 + w / 2 - 11} ${top + 2}q11 4 11 ${w * 0.36}V${95 - w * 0.36}q0 ${w * 0.28}-11 ${w * 0.34}z`}
        fill={color.shade}
      />
      <rect x={30 - w / 2 + 6} y={top + w * 0.3} width="4" height={h - w * 0.66} rx="2" fill={color.shine} />
      <rect x={30 - w / 2} y={96 - h * 0.55} width={w} height="2" fill={color.shade} />
    </svg>
  );
}
