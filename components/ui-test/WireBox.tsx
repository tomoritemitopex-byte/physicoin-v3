import type { ReactNode } from "react";

type WireBoxProps = {
  children: ReactNode;
  /** Outer layout classes (width, grid placement, etc.) */
  className?: string;
  /** Optional header label rendered in the wire frame */
  label?: string;
  /** Optional status tag shown on the right of the header */
  tag?: string;
  /** Ion glow intensity */
  glow?: "none" | "primary" | "secondary";
  /** Render the content area without the default padding */
  flush?: boolean;
};

const CHAMFER =
  "polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)";

/**
 * WireBox — Ion-Logic machined container.
 *
 * Geometry: 1px "wire" border with a 12px chamfer on the top-left and
 * bottom-right corners. Built with a clipped outer shell + clipped inner
 * surface so the 1px border follows the cut corners exactly.
 */
export function WireBox({
  children,
  className = "",
  label,
  tag,
  glow = "none",
  flush = false,
}: WireBoxProps) {
  const glowClass =
    glow === "primary"
      ? "shadow-[0_0_28px_rgba(0,240,255,0.10)]"
      : glow === "secondary"
        ? "shadow-[0_0_28px_rgba(112,0,255,0.14)]"
        : "";

  return (
    <div className={`relative ${glowClass} ${className}`}>
      {/* Outer shell = the wire border */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-wire"
        style={{ clipPath: CHAMFER }}
      />
      {/* Inner surface = the lattice recess */}
      <div
        className="relative bg-void-lattice/80 backdrop-blur-sm"
        style={{ clipPath: CHAMFER, margin: 1 }}
      >
        {label ? (
          <div className="flex items-center justify-between border-b border-wire px-4 py-2">
            <span className="font-mono text-[10px] font-medium tracking-[0.06em] text-ion-primary">
              {label}
            </span>
            {tag ? (
              <span className="font-mono text-[10px] tracking-[0.05em] text-plasma/40">
                {tag}
              </span>
            ) : null}
          </div>
        ) : null}
        <div className={flush ? "" : "p-4"}>{children}</div>
      </div>
    </div>
  );
}
