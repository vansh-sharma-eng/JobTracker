import { Send, Users, Trophy, Percent } from "lucide-react";

const StatsSection = ({ Nocard, interview, Offer, successRate, loading }) => {
  const items = [
    {
      label: "Applied",
      value: Nocard,
      hint: "Excludes saved roles",
      icon: Send,
      iconColor: "text-sky-400",
    },
    {
      label: "Interviews",
      value: interview,
      hint: "Active screening & rounds",
      icon: Users,
      iconColor: "text-amber-400",
    },
    {
      label: "Offers",
      value: Offer,
      hint: "Offers received",
      icon: Trophy,
      tone: "#6ee7b7",
      iconColor: "text-emerald-400",
    },
    {
      label: "Offer rate",
      value: `${successRate}%`,
      hint: "Offers out of applied",
      icon: Percent,
      iconColor: "text-slate-300",
    },
  ];

  return (
    <>
      {items.map(({ label, value, hint, icon: Icon, tone, iconColor }) => (
        <div
          key={label}
          className="card card-hover p-3 sm:p-5 bg-[var(--surface)] border border-[var(--border)]"
        >
          <div className="flex items-center justify-between mb-2 sm:mb-2.5 gap-1.5">
            <span className="text-xs sm:text-[13px] font-medium text-[var(--text-2)] truncate">
              {label}
            </span>
            <div className={`p-1.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] ${iconColor} shrink-0`}>
              <Icon size={14} />
            </div>
          </div>

          <div className="flex items-baseline gap-2">
            {loading ? (
              <div className="skeleton h-7 sm:h-8 w-16 sm:w-20 rounded-md my-0.5" />
            ) : (
              <span
                className="text-xl sm:text-2xl font-semibold tracking-tight tabular-nums leading-none"
                style={{ color: tone || "var(--text)" }}
              >
                {value ?? 0}
              </span>
            )}
          </div>

          <p className="hidden min-[400px]:block text-xs text-[var(--text-3)] mt-2">
            {hint}
          </p>
        </div>
      ))}
    </>
  );
};

export default StatsSection;
