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
  SAVED: "#94a3b8",
  APPLIED: "#38bdf8",
  INTERVIEW: "#fbbf24",
  OFFER: "#34d399",
  REJECTED: "#f87171",
};

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="rounded-xl p-3 bg-[var(--surface-2)] border border-[var(--border-strong)] shadow-2xl text-xs">
        <p className="font-semibold text-white mb-1">{label}</p>
        {payload.map((entry, index) => (
          <p key={index} className="flex items-center gap-2 font-medium" style={{ color: entry.color || "#e5e7eb" }}>
            <span>{entry.name}:</span>
            <span className="font-mono-human font-semibold text-white">{entry.value}</span>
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
        title="Analytics"
        subtitle="Overview of your applications, response rates, and sources"
      />

      <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1600px] w-full mx-auto">
        {/* Time Window Selector Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)]">
          <div className="flex items-center gap-2">
            <Compass size={18} className="text-emerald-400" />
            <div>
              <h2 className="text-sm font-semibold text-white leading-tight">
                Pipeline overview
              </h2>
              <p className="text-xs text-[var(--text-3)]">
                Based on your logged applications and status updates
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
        <section aria-label="Key metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card p-5 border-l-2 border-l-sky-400 bg-[var(--surface)]">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-[var(--text-2)]">
                Response rate
              </span>
              <Users size={15} className="text-sky-400" />
            </div>
            <div className="text-2xl font-semibold text-white mt-2 tabular-nums">
              {data.responseRate ?? 0}%
            </div>
            <p className="text-xs text-[var(--text-3)] mt-1">
              Moved past saved
            </p>
          </div>

          <div className="card p-5 border-l-2 border-l-amber-400 bg-[var(--surface)]">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-[var(--text-2)]">
                Interview rate
              </span>
              <TrendingUp size={15} className="text-amber-400" />
            </div>
            <div className="text-2xl font-semibold text-white mt-2 tabular-nums">
              {data.interviewRate ?? 0}%
            </div>
            <p className="text-xs text-[var(--text-3)] mt-1">
              Applied jobs reaching interview
            </p>
          </div>

          <div className="card p-5 border-l-2 border-l-emerald-400 bg-[var(--surface)]">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-[var(--text-2)]">
                Offer rate
              </span>
              <CheckCircle size={15} className="text-emerald-400" />
            </div>
            <div className="text-2xl font-semibold text-emerald-300 mt-2 tabular-nums">
              {data.offerRate ?? 0}%
            </div>
            <p className="text-xs text-[var(--text-3)] mt-1">
              Interviews converted to offers
            </p>
          </div>

          <div className="card p-5 border-l-2 border-l-rose-400 bg-[var(--surface)]">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-[var(--text-2)]">
                No reply (14d+)
              </span>
              <ArrowDownRight size={15} className="text-rose-400" />
            </div>
            <div className="text-2xl font-semibold text-white mt-2 tabular-nums">
              {data.ghostRate ?? 0}%
            </div>
            <p className="text-xs text-[var(--text-3)] mt-1">
              No updates in 14+ days
            </p>
          </div>
        </section>

        {/* Insights Banner */}
        {data.insights && data.insights.length > 0 && (
          <section className="card p-5 sm:p-6 bg-[var(--surface)] border border-emerald-500/20">
            <div className="flex items-center gap-2 mb-3 text-emerald-300 font-semibold text-sm">
              <Sparkles size={16} className="text-emerald-400" />
              <span>Notes from your data</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.insights.map((insight, idx) => (
                <div 
                  key={idx} 
                  className="p-3.5 rounded-lg bg-[var(--sidebar)] border border-[var(--border)] text-[13px] text-zinc-300 leading-relaxed flex items-start gap-2.5"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 mt-2 shrink-0" />
                  <span>{insight}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Funnel Progress */}
        {data.funnel && (
          <section className="card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="card-title text-sm font-semibold text-white">Stage breakdown</h3>
                <p className="text-xs text-[var(--text-3)]">Applications moving through each stage</p>
              </div>
            </div>

            <div className="space-y-3">
              {[
                { stage: "Applications Submitted", count: data.funnel.applied ?? 0, color: "bg-sky-400" },
                { stage: "Interviews Screened", count: data.funnel.interview ?? 0, color: "bg-amber-400" },
                { stage: "Offers Extended", count: data.funnel.offer ?? 0, color: "bg-emerald-400" },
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
                  <XAxis dataKey="week" stroke="#6b7280" tick={{ fontSize: 11 }} />
                  <YAxis stroke="#6b7280" allowDecimals={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="count" name="Applications" fill="#34d399" radius={[4, 4, 0, 0]} />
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
                  <XAxis dataKey="date" stroke="#6b7280" tick={{ fontSize: 11 }} />
                  <YAxis stroke="#6b7280" allowDecimals={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Line type="monotone" dataKey="count" name="Daily Count" stroke="#60a5fa" strokeWidth={2} dot={false} />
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
                      <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || "#34d399"} />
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
                    <XAxis dataKey="source" stroke="#6b7280" tick={{ fontSize: 11 }} />
                    <YAxis stroke="#6b7280" allowDecimals={false} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="count" name="Applications" fill="#60a5fa" radius={[4, 4, 0, 0]} />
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
