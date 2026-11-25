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
      className="seg w-full sm:w-auto overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden p-1 bg-[#10121b] border border-[var(--border)] rounded-xl"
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
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              isSelected
                ? "bg-[var(--surface-3)] text-white shadow-sm border border-indigo-500/35"
                : "text-[var(--text-2)] hover:text-white hover:bg-white/[0.03]"
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full transition-colors ${
                isSelected
                  ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/30"
                  : "bg-white/[0.08] text-[var(--text-3)]"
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
