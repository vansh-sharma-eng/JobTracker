const AnalyticsSkeleton = () => (
  <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1600px] w-full mx-auto">
    {/* Time Window Selector Bar Skeleton */}
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)]">
      <div className="space-y-2">
        <div className="skeleton h-4 w-36 rounded-md" />
        <div className="skeleton h-3 w-56 rounded-md" />
      </div>
      <div className="skeleton h-9 w-40 rounded-lg" />
    </div>

    {/* 4 KPI Cards (2x2 on phones, 4 cols on lg+) */}
    <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {[...Array(4)].map((_, i) => (
        <div
          key={i}
          className="card p-3 sm:p-5 space-y-2.5 bg-[var(--surface)] border border-[var(--border)]"
        >
          <div className="flex items-center justify-between">
            <div className="skeleton h-3.5 w-20 rounded-md" />
            <div className="skeleton h-4 w-4 rounded-md" />
          </div>
          <div className="skeleton h-7 w-16 rounded-md" />
          <div className="skeleton h-3 w-28 rounded-md hidden min-[400px]:block" />
        </div>
      ))}
    </section>

    {/* 4 Interactive Charts Grid */}
    <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {[...Array(4)].map((_, i) => (
        <div
          key={i}
          className="card p-5 space-y-3 bg-[var(--surface)] border border-[var(--border)]"
        >
          <div className="skeleton h-4 w-44 rounded-md" />
          <div className="skeleton h-[260px] w-full rounded-xl" />
        </div>
      ))}
    </section>
  </main>
);

export default AnalyticsSkeleton;
