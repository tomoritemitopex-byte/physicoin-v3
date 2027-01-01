import Link from "next/link";
import AppNav from "@/components/ui/AppNav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <AppNav />
      <main className="pb-24 lg:pb-0">{children}</main>
      <footer className="mx-auto max-w-[1280px] border-t border-wire px-4 pt-6 pb-24 text-center font-mono text-[11px] tracking-[0.03em] text-plasma/40 sm:px-6 lg:px-8 lg:pb-6">
        PHYSI · advisory, not official university communication ·{" "}
        <Link href="/terms" className="underline">
          terms
        </Link>
      </footer>
    </div>
  );
}
