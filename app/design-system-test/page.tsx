import { DataReadout } from "@/components/ui-test/DataReadout";
import { IonButton } from "@/components/ui-test/IonButton";
import { WireBox } from "@/components/ui-test/WireBox";

export const metadata = {
  title: "PHYSI — Ion-Logic Design System (sandbox)",
  robots: { index: false, follow: false },
};

/**
 * Design-system sandbox for the Ion-Logic rebuild.
 * Verifies the void, lattice, wire geometry, and shuttle/discharge motion.
 * Not linked from the app; safe to remove once Phase 2 lands.
 */
export default function DesignSystemTestPage() {
  return (
    <main className="lattice-bg min-h-screen bg-void p-6 text-plasma md:p-12">
      <div className="mx-auto max-w-5xl space-y-10">
        <header className="space-y-3">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.24em] text-ion-primary">
            PhysiChain OS // Design System
          </p>
          <h1 className="font-display text-4xl uppercase leading-none tracking-tight md:text-6xl">
            Ion<span className="text-ion-primary">-</span>Logic
          </h1>
          <p className="max-w-2xl font-mono text-xs uppercase leading-relaxed tracking-[0.14em] text-plasma/40">
            Structured void · vacuum lattice · 1px wire geometry · shuttle motion
          </p>
        </header>

        <section className="grid gap-4 md:grid-cols-2">
          <WireBox label="WireBox / Primary" tag="Recessed" glow="primary">
            <p className="font-mono text-xs leading-relaxed tracking-wide text-plasma/70">
              Machined container with a 1px wire border and chamfered corners.
              The surface sits recessed inside the void.
            </p>
          </WireBox>

          <WireBox label="WireBox / Secondary" tag="Ultraviolet" glow="secondary">
            <p className="font-mono text-xs leading-relaxed tracking-wide text-plasma/70">
              Ultraviolet glow marks high-energy events. Same geometry, different
              ion source.
            </p>
          </WireBox>

          <WireBox label="Readouts" tag="Sensor">
            <div className="grid grid-cols-2 gap-6">
              <DataReadout label="Quorum" value="67" unit="%" tone="primary" />
              <DataReadout label="Verified" value="2/3" tone="plasma" />
              <DataReadout label="Live feed" value="ONLINE" tone="secondary" flicker />
              <DataReadout label="Round" value="120" unit="s" tone="plasma" />
            </div>
          </WireBox>

          <WireBox label="Discharge" tag="Interaction">
            <div className="flex flex-wrap items-center gap-3">
              <IonButton>Confirm</IonButton>
              <IonButton tone="secondary">Abstain</IonButton>
              <IonButton disabled>Sealed</IonButton>
            </div>
            <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.14em] text-plasma/40">
              Click a button to fire a radial discharge.
            </p>
          </WireBox>
        </section>

        <section>
          <WireBox label="Scanlines / Palette" tag="Tokens" flush>
            <div className="grid grid-cols-2 gap-px bg-wire md:grid-cols-5">
              {[
                { name: "void", hex: "#020408", cls: "bg-void" },
                { name: "lattice", hex: "#0D1117", cls: "bg-void-lattice" },
                { name: "wire", hex: "#1B2635", cls: "bg-wire" },
                { name: "ion.primary", hex: "#00F0FF", cls: "bg-ion-primary" },
                { name: "ion.secondary", hex: "#7000FF", cls: "bg-ion-secondary" },
              ].map((token) => (
                <div key={token.name} className="bg-void-lattice p-4">
                  <div className={`mb-2 h-10 w-full border border-wire ${token.cls}`} />
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-plasma/70">
                    {token.name}
                  </p>
                  <p className="font-mono text-[10px] tracking-[0.1em] text-plasma/40">
                    {token.hex}
                  </p>
                </div>
              ))}
            </div>
          </WireBox>
        </section>
      </div>
    </main>
  );
}
