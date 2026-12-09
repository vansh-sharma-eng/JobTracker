const HeaderSkeleton = () => (
  <div className="h-[66px] px-4 sm:px-6 border-b border-[var(--border)] flex items-center justify-between">
    <div className="space-y-2">
      <div className="skeleton h-5 w-36 rounded-md" />
      <div className="skeleton h-3 w-52 rounded-md hidden sm:block" />
    </div>
    <div className="flex items-center gap-2.5">
      <div className="skeleton h-8 w-24 rounded-lg" />
      <div className="skeleton h-8 w-8 rounded-full" />
    </div>
  </div>
);

const PageSkeleton = ({ variant = "dashboard" }) => {
  if (variant === "welcome") {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex flex-col">
        <div className="w-full max-w-5xl mx-auto px-5 sm:px-8 h-20 flex items-center justify-between">
          <div className="skeleton h-7 w-32 rounded-md" />
          <div className="skeleton h-9 w-9 rounded-full" />
        </div>
        <div className="flex-1 w-full max-w-5xl mx-auto px-5 sm:px-8 pt-12 space-y-10">
          <div className="max-w-xl mx-auto space-y-4 flex flex-col items-center">
            <div className="skeleton h-3 w-40 rounded-md" />
            <div className="skeleton h-10 w-full rounded-lg" />
            <div className="skeleton h-4 w-4/5 rounded-md" />
            <div className="flex gap-3 pt-2">
              <div className="skeleton h-11 w-36 rounded-lg" />
              <div className="skeleton h-11 w-44 rounded-lg" />
            </div>
          </div>
          <div className="card p-5 grid grid-cols-1 md:grid-cols-3 gap-4 bg-[var(--surface)] border border-[var(--border)]">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="skeleton h-44 rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (variant === "auth") {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex flex-col">
        <div className="w-full max-w-5xl mx-auto px-5 sm:px-8 h-20 flex items-center justify-between">
          <div className="skeleton h-7 w-32 rounded-md" />
          <div className="skeleton h-9 w-9 rounded-full" />
        </div>
        <div className="flex-1 flex items-center justify-center px-4 pb-12">
          <div className="w-full max-w-[360px] card p-6 space-y-4 bg-[var(--surface)] border border-[var(--border)]">
            <div className="skeleton h-7 w-40 rounded-lg" />
            <div className="skeleton h-5 w-32 rounded-md" />
            <div className="skeleton h-9 w-full rounded-lg" />
            <div className="skeleton h-9 w-full rounded-lg" />
            <div className="skeleton h-10 w-full rounded-lg" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-[var(--bg)] flex flex-col">
      <HeaderSkeleton />

      {variant === "kanban" && (
        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1800px] mx-auto w-full">
          <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="card p-4 space-y-3 h-[420px] bg-[var(--surface)] border border-[var(--border)]">
                <div className="skeleton h-6 w-1/2 rounded-md" />
                <div className="skeleton h-24 w-full rounded-xl" />
                <div className="skeleton h-24 w-full rounded-xl" />
              </div>
            ))}
          </div>
        </div>
      )}

      {variant === "analytics" && (
        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
          <div className="skeleton h-9 w-48 rounded-lg" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="skeleton h-28 rounded-2xl" />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="skeleton h-64 rounded-2xl" />
            <div className="skeleton h-64 rounded-2xl" />
          </div>
        </div>
      )}

      {variant === "ai" && (
        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto w-full space-y-6">
          <div className="flex gap-2">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="skeleton h-9 w-28 rounded-lg" />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 card p-5 space-y-4 bg-[var(--surface)] border border-[var(--border)]">
              <div className="skeleton h-5 w-36 rounded-md" />
              <div className="skeleton h-10 w-full rounded-lg" />
              <div className="skeleton h-28 w-full rounded-lg" />
              <div className="skeleton h-10 w-full rounded-lg" />
            </div>
            <div className="lg:col-span-7 card p-6 space-y-4 bg-[var(--surface)] border border-[var(--border)]">
              <div className="skeleton h-5 w-44 rounded-md" />
              <div className="skeleton h-48 w-full rounded-xl" />
            </div>
          </div>
        </div>
      )}

      {variant === "tags" && (
        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto w-full space-y-6">
          <div className="card p-6 space-y-4 bg-[var(--surface)] border border-[var(--border)]">
            <div className="skeleton h-5 w-28 rounded-md" />
            <div className="skeleton h-10 w-full rounded-lg" />
            <div className="flex gap-2">
              {[...Array(7)].map((_, i) => (
                <div key={i} className="skeleton h-7 w-7 rounded-full" />
              ))}
            </div>
          </div>
          <div className="card p-6 space-y-3 bg-[var(--surface)] border border-[var(--border)]">
            <div className="skeleton h-5 w-32 rounded-md" />
            {[...Array(4)].map((_, i) => (
              <div key={i} className="skeleton h-11 w-full rounded-lg" />
            ))}
          </div>
        </div>
      )}

      {variant === "settings" && (
        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-3xl mx-auto w-full space-y-6">
          <div className="card p-6 space-y-4 bg-[var(--surface)] border border-[var(--border)]">
            <div className="skeleton h-5 w-32 rounded-md" />
            <div className="flex items-center gap-4">
              <div className="skeleton h-20 w-20 rounded-full" />
              <div className="space-y-2 flex-1">
                <div className="skeleton h-4 w-48 rounded-md" />
                <div className="skeleton h-9 w-32 rounded-lg" />
              </div>
            </div>
          </div>
          <div className="card p-6 space-y-4 bg-[var(--surface)] border border-[var(--border)]">
            <div className="skeleton h-5 w-32 rounded-md" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="skeleton h-10 w-full rounded-lg" />
              <div className="skeleton h-10 w-full rounded-lg" />
            </div>
          </div>
          <div className="card p-6 space-y-4 bg-[var(--surface)] border border-[var(--border)]">
            <div className="skeleton h-5 w-36 rounded-md" />
            <div className="skeleton h-10 w-full rounded-lg" />
          </div>
        </div>
      )}

      {variant === "dashboard" && (
        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto w-full space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="card p-5 space-y-3 bg-[var(--surface)] border border-[var(--border)]">
                <div className="skeleton h-4 w-24 rounded-md" />
                <div className="skeleton h-7 w-16 rounded-md" />
                <div className="skeleton h-3 w-32 rounded-md" />
              </div>
            ))}
          </div>
          <div className="card p-5 space-y-4 bg-[var(--surface)] border border-[var(--border)]">
            <div className="flex items-center justify-between gap-4">
              <div className="skeleton h-9 w-56 rounded-lg" />
              <div className="skeleton h-9 w-40 rounded-lg hidden sm:block" />
            </div>
            {[...Array(5)].map((_, i) => (
              <div key={i} className="skeleton h-12 w-full rounded-xl" />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default PageSkeleton;
