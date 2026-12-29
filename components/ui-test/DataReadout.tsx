type DataReadoutProps = {
  label: string;
  value: string | number;
  unit?: string;
  /** Apply the high-frequency sensor flicker (use sparingly) */
  flicker?: boolean;
  tone?: "primary" | "secondary" | "plasma";
  className?: string;
};

const TONE = {
  primary: "text-ion-primary",
  secondary: "text-ion-secondary",
  plasma: "text-plasma",
} as const;

/**
 * DataReadout — Ion-Logic machine readout.
 *
 * A monospace label + tabular value pair. With `flicker` the value
 * simulates a live sensor readout; otherwise it is static and readable.
 */
export function DataReadout({
  label,
  value,
  unit,
  flicker = false,
  tone = "plasma",
  className = "",
}: DataReadoutProps) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <span className="font-mono text-[10px] font-medium tracking-[0.06em] text-plasma/40">
        {label}
      </span>
      <span
        className={`font-mono text-2xl font-bold tabular-nums leading-none ${TONE[tone]} ${
          flicker ? "animate-flicker" : ""
        }`}
      >
        {value}
        {unit ? (
          <span className="ml-1 text-xs font-normal tracking-[0.1em] text-plasma/40">
            {unit}
          </span>
        ) : null}
      </span>
    </div>
  );
}
