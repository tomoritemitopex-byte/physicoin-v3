import Link from "next/link";
import AppNav from "@/components/ui/AppNav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col text-ink">
      <AppNav />
      <main className="flex-1 pb-24 lg:pb-0">{children}</main>
      <footer className="app-footer border-t border-border px-4 pb-24 pt-6 text-center font-mono text-[10px] tracking-[0.04em] text-muted lg:pb-6">
        <span className="mx-auto block max-w-[1280px] sm:px-6 lg:px-8">
          PHYSI · advisory, not official university communication ·{" "}
          <Link href="/terms" className="underline">
            terms
          </Link>
        </span>
      </footer>
    </div>
  );
}
