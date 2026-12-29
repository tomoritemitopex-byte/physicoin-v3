import "./globals.css";
import { Archivo_Black, Space_Grotesk, Space_Mono } from "next/font/google";
import { WireBox } from "@/components/ui-test/WireBox";
import { DataReadout } from "@/components/ui-test/DataReadout";
import AppNav from "@/components/ui/AppNav";

const display = Archivo_Black({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-display",
  display: "swap",
});
const ui = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-ui",
  display: "swap",
});
const mono = Space_Mono({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata = {
  title: "PHYSI — Ion-Logic OS",
  description:
    "PHYSI is a student-powered advisory feed for campus timetable changes. Post a venue change, coursemates confirm it by weighted quorum, and confirmed changes are sealed into the PhysiChain block chain. Advisory, not official university communication. $PHY is experimental campus credit with no cash value.",
  metadataBase: new URL("https://physicoin.vercel.app"),
  openGraph: {
    title: "PHYSI — Ion-Logic OS",
    description:
      "Student-powered advisory feed for campus timetable changes. Weighted-quorum confirmation, PhysiChain block seals, $PHY campus credit. Advisory, not official university communication.",
    type: "website",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#020408",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${ui.variable} ${mono.variable}`}>
      <body className="lattice-bg bg-void min-h-screen flex flex-col text-plasma">
        {/* HUD: System Status Strip */}
        <header className="fixed top-0 left-0 right-0 z-50 p-3 pointer-events-none">
          <div className="mx-auto max-w-7xl flex items-center justify-between">
            <WireBox label="System" tag="Online" className="py-1 px-3 scale-90 origin-left pointer-events-auto">
              <div className="flex items-center gap-3">
                <div className="h-2 w-2 rounded-full bg-ion-primary animate-telemetry shadow-[0_0_8px_rgba(0,240,255,0.6)]" />
                <span className="font-mono text-[10px] tracking-[0.08em] text-ion-primary">
                  PhysiChain // Active
                </span>
              </div>
            </WireBox>

            <div className="flex items-center gap-6">
              <div className="hidden md:block">
                <DataReadout label="Network Latency" value="12" unit="ms" tone="plasma" />
              </div>
              <div className="hidden md:block">
                <DataReadout label="Block Height" value="842" tone="secondary" flicker />
              </div>
            </div>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-grow pt-20 pb-24 md:pt-24">
          {children}
        </main>

        {/* Command Dock: Floating Navigation */}
        <AppNav />
      </body>
    </html>
  );
}