import { Send, Users, Trophy, Percent } from "lucide-react";

const StatsSection = ({ Nocard, interview, Offer, successRate, loading }) => {
  const items = [
    { 
      label: "Total Applied", 
      value: Nocard, 
      hint: "Excludes saved-only jobs", 
      icon: Send,
      color: "from-indigo-600/15 to-transparent",
      iconColor: "text-indigo-400",
      accentBorder: "border-indigo-500/25"
    },
    { 
      label: "Interviews Active", 
      value: interview, 
      hint: "Screening & rounds ongoing", 
      icon: Users,
      color: "from-amber-500/15 to-transparent",
      iconColor: "text-amber-400",
      accentBorder: "border-amber-500/25"
    },
    { 
      label: "Offers Received", 
      value: Offer, 
      hint: "Successful conversions", 
      icon: Trophy, 
      tone: "#818cf8",
      color: "from-emerald-500/15 to-transparent",
      iconColor: "text-emerald-400",
      accentBorder: "border-emerald-500/25"
    },
    { 
      label: "Offer Success Rate", 
      value: `${successRate}%`, 
      hint: "Offers / Applied ratio", 
      icon: Percent,
      color: "from-indigo-500/15 to-transparent",
      iconColor: "text-indigo-400",
      accentBorder: "border-indigo-500/25"
    },
  ];

  return (
    <>
      {items.map(({ label, value, hint, icon: Icon, tone, color, iconColor, accentBorder }) => (
        <div 
          key={label} 
          className={`card card-hover p-4 sm:p-5 relative overflow-hidden group bg-gradient-to-b ${color} border ${accentBorder}`}
        >
          {/* Subtle top edge glow on hover */}
          <div className="absolute top-0 left-0 right-0 h-[1.5px] bg-gradient-to-r from-transparent via-white/10 group-hover:via-indigo-500/60 to-transparent transition-all" />

          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-[var(--text-2)] uppercase tracking-wider">
              {label}
            </span>
            <div className={`p-2 rounded-xl bg-black/40 border border-white/5 ${iconColor} shrink-0 shadow-sm`}>
              <Icon size={16} />
            </div>
          </div>

          <div className="flex items-baseline gap-2">
            {loading ? (
              <div className="skeleton h-8 w-20 rounded-md my-0.5" />
            ) : (
              <span 
                className="text-2xl sm:text-3xl font-extrabold tracking-tight" 
                style={{ color: tone || "var(--text)" }}
              >
                {value ?? 0}
              </span>
            )}
          </div>

          <p className="caption text-[11px] text-[var(--text-3)] mt-1.5 flex items-center gap-1">
            <span>{hint}</span>
          </p>
        </div>
      ))}
    </>
  );
};

export default StatsSection;
