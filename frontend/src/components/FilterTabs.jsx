const TABS = [
  { key: null, label: "All" },
  { key: "SAVED", label: "Saved" },
  { key: "APPLIED", label: "Applied" },
  { key: "INTERVIEW", label: "Interview" },
  { key: "OFFER", label: "Offer" },
  { key: "REJECTED", label: "Rejected" },
];

const FilterTabs = ({ counts = {}, activeStatus, onSelect }) => {
  const countFor = (key) => (key === null ? counts.total ?? 0 : counts[key] ?? 0);

  return (
    <div
      className="seg w-full sm:w-auto overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden p-1 bg-[var(--sidebar)] border border-[var(--border)] rounded-xl"
      role="tablist"
      aria-label="Filter by status"
    >
      {TABS.map((tab) => {
        const isSelected = activeStatus === tab.key;
        return (
          <button
            key={tab.label}
            role="tab"
            type="button"
            aria-selected={isSelected}
            onClick={() => onSelect(tab.key)}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              isSelected
                ? "bg-[var(--surface-3)] text-white shadow-sm border border-white/15"
                : "text-[var(--text-2)] hover:text-[var(--hover-text)] hover:bg-[var(--hover-bg)]"
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`font-mono-human text-[11px] font-medium px-1.5 py-0.5 rounded-full transition-colors tabular-nums ${
                isSelected
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "bg-[var(--active-bg)] text-[var(--text-3)]"
              }`}
            >
              {countFor(tab.key)}
            </span>
          </button>
        );
      })}
    </div>
  );
};

export default FilterTabs;
