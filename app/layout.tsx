import "./globals.css";
import { Archivo_Black, Space_Grotesk, Space_Mono } from "next/font/google";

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
        <main className="flex-grow">{children}</main>
      </body>
    </html>
  );
}
