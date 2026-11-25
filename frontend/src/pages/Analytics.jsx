import { useEffect, useState, useCallback } from "react";
import toast from "react-hot-toast";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  Legend,
} from "recharts";
import { 
  Sparkles, 
  TrendingUp, 
  Users, 
  CheckCircle, 
  ArrowDownRight, 
  Calendar,
  Compass
} from "lucide-react";
import Header from "../components/Header";
import { fetchAnalytics } from "../api/analytics";

const STATUS_COLORS = {
  SAVED: "#c084fc",
  APPLIED: "#38bdf8",
  INTERVIEW: "#fbbf24",
  OFFER: "#818cf8",
  REJECTED: "#f87171",
};

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="rounded-xl p-3 bg-[#131b26]/95 border border-[var(--border-strong)] shadow-2xl backdrop-blur-md text-xs">
        <p className="font-bold text-white mb-1">{label}</p>
        {payload.map((entry, index) => (
          <p key={index} className="flex items-center gap-2 font-medium" style={{ color: entry.color || "#c7d2fe" }}>
            <span>{entry.name}:</span>
            <span className="font-bold text-white">{entry.value}</span>
          </p>
        ))}
      </div>
    );
  }
  return null;
};

const Analytics = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [daysBack, setDaysBack] = useState(90);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await fetchAnalytics(daysBack);
      setData(result);
    } catch {
      toast.error("Could not load analytics");
    } finally {
      setLoading(false);
    }
  }, [daysBack]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading || !data) {
    return (
      <>
        <Header 
          title="Pipeline Intelligence & Analytics" 
          subtitle="Real-time conversion metrics and ATS health" 
        />
        <div className="p-8 max-w-7xl mx-auto space-y-6">
          <div className="skeleton h-10 w-48 rounded-lg" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="skeleton h-28 rounded-2xl" />
            ))}
          </div>
          <div className="skeleton h-64 rounded-2xl" />
        </div>
      </>
    );
  }

  const pieData = Object.entries(data.statusBreakdown || {}).map(([status, count]) => ({
    name: status,
    value: count,
  }));

  const sourceData = Object.entries(data.applicationsBySource || {}).map(([source, count]) => ({
    source,
    count,
  }));

  const weeklyData = data.applicationsPerWeek || [];
  const dailyData = data.applicationsOverTime || [];

  return (
    <>
      <Header
        title="Pipeline Intelligence & Analytics"
        subtitle="Data-driven intelligence across your entire job hunting lifecycle"
      />

      <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1600px] w-full mx-auto">
        {/* Time Window Selector Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)]">
          <div className="flex items-center gap-2">
            <Compass size={18} className="text-[#818cf8]" />
            <div>
              <h2 className="text-sm font-bold text-white leading-tight">
                Conversion Funnel & Velocity
              </h2>
              <p className="caption text-[11px] text-[var(--text-3)]">
                Based on your logged applications and recruiter status changes
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Calendar size={14} className="text-[var(--text-3)]" />
            <select
              value={daysBack}
              onChange={(e) => setDaysBack(Number(e.target.value))}
              aria-label="Filter analytics by days"
              className="input !h-9 !w-auto text-xs font-semibold py-0 pr-8"
            >
              <option value={30}>Last 30 Days</option>
              <option value={90}>Last 90 Days (Quarter)</option>
              <option value={180}>Last 6 Months</option>
              <option value={365}>Last 1 Year</option>
            </select>
          </div>
        </div>

        {/* 4 KPI Metric Cards */}
        <section aria-label="Key Performance Indicators" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card p-5 border-l-4 border-l-sky-400 bg-gradient-to-b from-sky-500/10 to-transparent">
            <div className="flex items-center justify-between">
              <span className="caption text-xs font-bold text-[var(--text-2)] uppercase tracking-wider">
                Recruiter Response
              </span>
              <Users size={16} className="text-sky-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-white mt-2">
              {data.responseRate ?? 0}%
            </div>
            <p className="caption text-[11px] text-[var(--text-3)] mt-1">
              Applications advancing past saved
            </p>
          </div>

          <div className="card p-5 border-l-4 border-l-amber-400 bg-gradient-to-b from-amber-500/10 to-transparent">
            <div className="flex items-center justify-between">
              <span className="caption text-xs font-bold text-[var(--text-2)] uppercase tracking-wider">
                Interview Rate
              </span>
              <TrendingUp size={16} className="text-amber-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-white mt-2">
              {data.interviewRate ?? 0}%
            </div>
            <p className="caption text-[11px] text-[var(--text-3)] mt-1">
              Applied jobs reaching interview
            </p>
          </div>

          <div className="card p-5 border-l-4 border-l-[#6366f1] bg-gradient-to-b from-[#6366f1]/15 to-transparent">
            <div className="flex items-center justify-between">
              <span className="caption text-xs font-bold text-[var(--text-2)] uppercase tracking-wider">
                Offer Conversion
              </span>
              <CheckCircle size={16} className="text-[#818cf8]" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-[#818cf8] mt-2">
              {data.offerRate ?? 0}%
            </div>
            <p className="caption text-[11px] text-[var(--text-3)] mt-1">
              Interviews converted to offers
            </p>
          </div>

          <div className="card p-5 border-l-4 border-l-red-400 bg-gradient-to-b from-red-500/10 to-transparent">
            <div className="flex items-center justify-between">
              <span className="caption text-xs font-bold text-[var(--text-2)] uppercase tracking-wider">
                Ghosting / Inactive
              </span>
              <ArrowDownRight size={16} className="text-red-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-white mt-2">
              {data.ghostRate ?? 0}%
            </div>
            <p className="caption text-[11px] text-[var(--text-3)] mt-1">
              No updates in 14+ days
            </p>
          </div>
        </section>

        {/* Actionable Insights Banner */}
        {data.insights && data.insights.length > 0 && (
          <section className="card p-5 sm:p-6 bg-gradient-to-r from-[#0d1f1c] via-[#0e1722] to-[var(--surface)] border border-[#6366f1]/30">
            <div className="flex items-center gap-2 mb-3 text-[#818cf8] font-bold text-sm">
              <Sparkles size={16} className="text-[#818cf8]" />
              <span>Pipeline Optimization Insights</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.insights.map((insight, idx) => (
                <div 
                  key={idx} 
                  className="p-3.5 rounded-xl bg-black/40 border border-white/5 text-xs text-zinc-300 leading-relaxed flex items-start gap-2.5"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#818cf8] mt-1.5 shrink-0" />
                  <span>{insight}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Recruitment Funnel Progress */}
        {data.funnel && (
          <section className="card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="card-title text-sm font-bold text-white">Stage Conversion Funnel</h3>
                <p className="caption text-[11px] text-[var(--text-3)]">Cumulative progression through hiring gates</p>
              </div>
            </div>

            <div className="space-y-3">
              {[
                { stage: "Applications Submitted", count: data.funnel.applied ?? 0, color: "bg-sky-500" },
                { stage: "Interviews Screened", count: data.funnel.interview ?? 0, color: "bg-amber-500" },
                { stage: "Offers Extended", count: data.funnel.offer ?? 0, color: "bg-[#6366f1]" },
              ].map((step, idx) => {
                const total = Math.max(data.funnel.applied || 1, 1);
                const pct = Math.min(Math.round((step.count / total) * 100), 100);

                return (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-[var(--text)]">{step.stage}</span>
                      <span className="text-[var(--text-2)]">{step.count} ({pct}%)</span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[var(--surface-3)] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${step.color} transition-all duration-500`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 4 Interactive Charts Grid */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Weekly Velocity */}
          <div className="card p-5 space-y-3">
            <h3 className="card-title text-sm">Weekly Application Velocity</h3>
            <div className="h-[260px] w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="week" stroke="#58736f" tick={{ fontSize: 11 }} />
                  <YAxis stroke="#58736f" allowDecimals={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="count" name="Applications" fill="#6366f1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Daily Timeline */}
          <div className="card p-5 space-y-3">
            <h3 className="card-title text-sm">Applications Over Time</h3>
            <div className="h-[260px] w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={dailyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="date" stroke="#58736f" tick={{ fontSize: 11 }} />
                  <YAxis stroke="#58736f" allowDecimals={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Line type="monotone" dataKey="count" name="Daily Count" stroke="#818cf8" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Status Breakdown Pie */}
          <div className="card p-5 space-y-3">
            <h3 className="card-title text-sm">Application Status Breakdown</h3>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={65}
                    outerRadius={95}
                    paddingAngle={3}
                    stroke="none"
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || "#6366f1"} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                  <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Source Breakdown */}
          <div className="card p-5 space-y-3">
            <h3 className="card-title text-sm">Pipeline by Source</h3>
            <div className="h-[260px] w-full pt-2">
              {sourceData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-[var(--text-3)]">
                  No source data yet — tag sources like LinkedIn or Referral.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sourceData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="source" stroke="#58736f" tick={{ fontSize: 11 }} />
                    <YAxis stroke="#58736f" allowDecimals={false} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="count" name="Applications" fill="#818cf8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </section>
      </main>
    </>
  );
};

export default Analytics;
