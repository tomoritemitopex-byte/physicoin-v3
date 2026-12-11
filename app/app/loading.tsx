export default function AppLoading() {
  return (
    <div className="mx-auto max-w-[1280px] px-4 pb-24 lg:pb-10" role="status" aria-label="Loading">
      <div className="py-5">
        <div className="h-3 w-24 animate-pulse rounded-full bg-ink-2" />
        <div className="mt-3 h-10 w-64 animate-pulse rounded-lg bg-ink-2" />
      </div>
      <div className="mt-2 space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="border-2 border-ink/15 bg-paper-2 p-4">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 animate-pulse rounded-full bg-ink-2" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-1/3 animate-pulse rounded-full bg-ink-2" />
                <div className="h-3 w-2/3 animate-pulse rounded-full bg-ink-2" />
              </div>
              <div className="h-6 w-14 animate-pulse rounded-full bg-ink-2" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
