import "./globals.css";
import { Syne, Space_Grotesk, IBM_Plex_Mono } from "next/font/google";
import TallyDepth from "@/components/tally/TallyDepth";
import SpaceBackdrop from "@/components/spatial/SpaceBackdrop";
import SpaceTransition from "@/components/spatial/SpaceTransition";

const display = Syne({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-display",
  display: "swap",
});
const ui = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ui",
  display: "swap",
});
const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata = {
  title: "PHYSI — The Tally House",
  description:
    "PHYSI is a student-powered advisory feed for campus timetable changes. Post a venue change, coursemates confirm it by weighted quorum, and confirmed changes are sealed into the PhysiChain block chain. Advisory, not official university communication. $PHY is experimental campus credit with no cash value.",
  metadataBase: new URL("https://physicoin.vercel.app"),
  openGraph: {
    title: "PHYSI — The Tally House",
    description:
      "A public notice for what moved. Votes have weight. Blocks get sealed. $PHY is kept, not spent. Advisory, not official university communication.",
    type: "website",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#05070D",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${ui.variable} ${mono.variable}`}>
      <body className="min-h-screen bg-paper font-ui text-ink antialiased">
        <SpaceBackdrop />
        <TallyDepth />
        <main className="relative z-10 flex-grow">
          <SpaceTransition>{children}</SpaceTransition>
        </main>
      </body>
    </html>
  );
}
