import Link from "next/link";

export default function AppNotFound() {
  return (
    <div className="mx-auto max-w-[1280px] px-4 pb-24 lg:pb-10">
      <div className="mt-10 border-[3px] border-ink bg-paper-2 p-6 shadow-brutal sm:p-8">
        <p className="kicker text-brick">off the road</p>
        <h1 className="mt-2 text-3xl sm:text-4xl">NO SUCH DOOR.</h1>
        <p className="mt-3 max-w-lg text-[15px] leading-6 text-ink/70">
          This door is not on the map. Nothing was faked to fill it — head back
          to a door that exists.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link
            href="/app/roadmap"
            className="rounded-brutal border-2 border-ink bg-lime px-4 py-2 font-mono text-[12px] font-bold uppercase tracking-[0.08em] text-ink-2 shadow-brutal-sm hover:bg-lime/85"
          >
            road
          </Link>
          <Link
            href="/app"
            className="rounded-brutal border-2 border-ink bg-paper-2 px-4 py-2 font-mono text-[12px] font-bold uppercase tracking-[0.08em] text-ink shadow-brutal-sm hover:bg-ink-2"
          >
            feed
          </Link>
          <Link
            href="/app/mining"
            className="rounded-brutal border-2 border-ink bg-paper-2 px-4 py-2 font-mono text-[12px] font-bold uppercase tracking-[0.08em] text-ink shadow-brutal-sm hover:bg-ink-2"
          >
            mine
          </Link>
        </div>
      </div>
    </div>
  );
}
