"use client";

import { useCallback, useRef, useState, type ButtonHTMLAttributes } from "react";

type IonButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: "primary" | "secondary";
};

type Pulse = { id: number; x: number; y: number };

/**
 * IonButton — Ion-Logic kinetic button.
 *
 * Motion: on pointer-down a radial "discharge" expands from the point of
 * contact and fades. Uses only transform + opacity so it stays smooth on
 * low-power devices. Respects prefers-reduced-motion via CSS.
 */
export function IonButton({
  children,
  className = "",
  tone = "primary",
  onClick,
  disabled,
  ...rest
}: IonButtonProps) {
  const [pulses, setPulses] = useState<Pulse[]>([]);
  const nextId = useRef(0);
  const baseClass = tone === "secondary" ? "ion-btn ion-btn--secondary" : "ion-btn";

  const spawnPulse = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    const id = ++nextId.current;
    const rect = e.currentTarget.getBoundingClientRect();
    setPulses((current) => [
      ...current,
      { id, x: e.clientX - rect.left, y: e.clientY - rect.top },
    ]);
    window.setTimeout(() => {
      setPulses((current) => current.filter((p) => p.id !== id));
    }, 420);
  }, []);

  return (
    <button
      {...rest}
      disabled={disabled}
      className={`${baseClass} ${className}`}
      onPointerDown={disabled ? undefined : spawnPulse}
      onClick={onClick}
    >
      {pulses.map((pulse) => (
        <span
          key={pulse.id}
          aria-hidden="true"
          className="pointer-events-none absolute h-24 w-24 rounded-full bg-ion-primary/50 animate-discharge"
          style={{ left: pulse.x - 48, top: pulse.y - 48 }}
        />
      ))}
      <span className="relative z-10">{children}</span>
    </button>
  );
}
