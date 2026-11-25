import { useEffect, useState, useCallback } from "react";
import { safeHttpUrl } from "../utils/safeUrl";
import toast from "react-hot-toast";
import {
  CalendarPlus,
  ExternalLink,
  Clock,
  Bookmark,
  Send,
  MessageSquare,
  Trophy,
  XCircle,
  GripVertical,
  ChevronDown
} from "lucide-react";
import Header from "../components/Header";
import { fetchJobs, updateJobStatus } from "../api/jobs";
import { getGoogleCalendarLink } from "../api/integrations";

const COLUMNS = [
  {
    key: "SAVED",
    label: "Saved",
    icon: Bookmark,
    color: "#c084fc",
    border: "border-purple-500/25",
    badge: "bg-purple-500/15 text-purple-300"
  },
  {
    key: "APPLIED",
    label: "Applied",
    icon: Send,
    color: "#38bdf8",
    border: "border-sky-500/25",
    badge: "bg-sky-500/15 text-sky-300"
  },
  {
    key: "INTERVIEW",
    label: "Interview",
    icon: MessageSquare,
    color: "#fbbf24",
    border: "border-amber-500/25",
    badge: "bg-amber-500/15 text-amber-300"
  },
  {
    key: "OFFER",
    label: "Offer",
    icon: Trophy,
    color: "#818cf8",
    border: "border-indigo-500/25",
    badge: "bg-indigo-500/15 text-indigo-300"
  },
  {
    key: "REJECTED",
    label: "Rejected",
    icon: XCircle,
    color: "#f87171",
    border: "border-red-500/25",
    badge: "bg-red-500/15 text-red-300"
  },
];

const EMPTY_BOARD = {
  SAVED: [],
  APPLIED: [],
  INTERVIEW: [],
  OFFER: [],
  REJECTED: []
};

const LOCATION_DOT = {
  REMOTE: "#818cf8",
  HYBRID: "#fbbf24",
  ONSITE: "#38bdf8",
  "ON-SITE": "#38bdf8",
};

export default function Kanban() {
  const [board, setBoard] = useState(EMPTY_BOARD);
  const [loading, setLoading] = useState(true);
  const [draggedJobId, setDraggedJobId] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchJobs({ size: 250, sort: "createdAt,desc" });
      const next = { SAVED: [], APPLIED: [], INTERVIEW: [], OFFER: [], REJECTED: [] };
      (data.content || []).forEach((job) => {
        if (next[job.status]) {
          next[job.status].push(job);
        } else {
          next.SAVED.push(job);
        }
      });
      setBoard(next);
    } catch {
      toast.error("Could not load kanban board");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  const moveJob = async (jobId, targetStatus) => {
    let sourceStatus = null;
    let jobToMove = null;

    for (const [colKey, items] of Object.entries(board)) {
      const found = items.find((j) => String(j.id) === String(jobId));
      if (found) {
        sourceStatus = colKey;
        jobToMove = found;
        break;
      }
    }

    if (!jobToMove || sourceStatus === targetStatus) return;

    const previousBoard = JSON.parse(JSON.stringify(board));

    setBoard((prev) => {
      const updatedSource = prev[sourceStatus].filter((j) => String(j.id) !== String(jobId));
      const updatedDest = [{ ...jobToMove, status: targetStatus }, ...prev[targetStatus]];
      return {
        ...prev,
        [sourceStatus]: updatedSource,
        [targetStatus]: updatedDest,
      };
    });

    try {
      await updateJobStatus(jobId, targetStatus);
      toast.success(`Moved to ${targetStatus.toLowerCase()}`);
    } catch {
      toast.error("Failed to update status");
      setBoard(previousBoard);
    }
  };

  const handleDragStart = (e, job, colKey) => {
    setDraggedJobId(job.id);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("application/json", JSON.stringify({ jobId: job.id, sourceCol: colKey }));
  };

  const handleDragEnd = () => {
    setDraggedJobId(null);
    setDragOverCol(null);
  };

  const handleDragOver = (e, colKey) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverCol !== colKey) {
      setDragOverCol(colKey);
    }
  };

  const handleDragLeave = (e, colKey) => {
    if (!e.currentTarget.contains(e.relatedTarget)) {
      if (dragOverCol === colKey) {
        setDragOverCol(null);
      }
    }
  };

  const handleDrop = (e, destCol) => {
    e.preventDefault();
    setDragOverCol(null);
    setDraggedJobId(null);

    let jobId = null;
    try {
      const raw = e.dataTransfer.getData("application/json");
      if (raw) {
        const parsed = JSON.parse(raw);
        jobId = parsed.jobId;
      }
    } catch {
      jobId = null;
    }

    if (!jobId && draggedJobId) {
      jobId = draggedJobId;
    }

    if (jobId) {
      moveJob(jobId, destCol);
    }
  };

  const handleAddCalendar = async (e, jobId) => {
    e.stopPropagation();
    try {
      const { calendarUrl } = await getGoogleCalendarLink(jobId);
      if (calendarUrl) {
        window.open(calendarUrl, "_blank", "noopener,noreferrer");
      }
    } catch {
      toast.error("Could not generate calendar link");
    }
  };

  return (
    <>
      <Header
        title="Interactive Pipeline Kanban"
        subtitle="Drag applications across recruiting stages to auto-sync statuses"
        onSyncSuccess={loadJobs}
      />

      <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col w-full max-w-[1800px] mx-auto overflow-hidden">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-4">
            {COLUMNS.map((col) => (
              <div key={col.key} className="card p-4 space-y-3 h-[420px] bg-[var(--surface)]">
                <div className="skeleton h-6 w-1/2 rounded-md" />
                <div className="skeleton h-24 w-full rounded-xl" />
                <div className="skeleton h-24 w-full rounded-xl" />
              </div>
            ))}
          </div>
        ) : (
          <div className="flex xl:grid xl:grid-cols-5 gap-4.5 overflow-x-auto pb-4 snap-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {COLUMNS.map((col) => {
              const items = board[col.key] || [];
              const Icon = col.icon;
              const isOver = dragOverCol === col.key;

              return (
                <section
                  key={col.key}
                  aria-label={`${col.label} stage column`}
                  className={`min-w-[280px] sm:min-w-[310px] xl:min-w-0 flex-1 flex flex-col rounded-2xl bg-[var(--surface)] border ${
                    isOver ? "border-indigo-500 shadow-indigo-500/20 shadow-xl" : col.border
                  } shadow-lg shadow-black/30 overflow-hidden snap-start transition-all duration-200`}
                  onDragOver={(e) => handleDragOver(e, col.key)}
                  onDragLeave={(e) => handleDragLeave(e, col.key)}
                  onDrop={(e) => handleDrop(e, col.key)}
                >
                  {/* Column Header */}
                  <div
                    className="p-3.5 flex items-center justify-between border-b border-[var(--border)] bg-[#10121b]"
                    style={{ borderTop: `3px solid ${col.color}` }}
                  >
                    <div className="flex items-center gap-2">
                      <Icon size={16} style={{ color: col.color }} />
                      <h2 className="font-bold text-xs uppercase tracking-wider text-white">
                        {col.label}
                      </h2>
                    </div>
                    <span className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full ${col.badge}`}>
                      {items.length}
                    </span>
                  </div>

                  {/* Column Drop Area */}
                  <div
                    className={`p-3 flex-1 flex flex-col gap-2.5 overflow-y-auto max-h-[calc(100vh-210px)] min-h-[220px] transition-colors duration-150 ${
                      isOver ? "bg-indigo-600/10" : ""
                    }`}
                  >
                    {items.length === 0 ? (
                      <div className={`flex-1 flex flex-col items-center justify-center p-6 text-center border-2 border-dashed ${
                        isOver ? "border-indigo-500/60 bg-indigo-500/5" : "border-[var(--border)]"
                      } rounded-xl my-2 transition-colors`}>
                        <p className="caption text-[11px] text-[var(--text-3)] font-medium">
                          {isOver ? "Drop to move here" : `No applications in ${col.label.toLowerCase()}`}
                        </p>
                      </div>
                    ) : (
                      items.map((job) => {
                        const dotColor = LOCATION_DOT[job.locationType] || "#64748b";
                        const isDragging = draggedJobId === job.id;

                        return (
                          <article
                            key={job.id}
                            draggable
                            onDragStart={(e) => handleDragStart(e, job, col.key)}
                            onDragEnd={handleDragEnd}
                            className={`card p-3.5 flex flex-col gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] transition-all cursor-grab active:cursor-grabbing hover:border-[var(--border-strong)] hover:shadow-md ${
                              isDragging
                                ? "opacity-40 scale-95 border-dashed border-indigo-400 rotate-1 shadow-2xl"
                                : ""
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <h3 className="font-bold text-white text-xs sm:text-sm truncate leading-tight">
                                    {job.companyName}
                                  </h3>
                                  {safeHttpUrl(job.jobUrl) && (
                                    <a
                                      href={safeHttpUrl(job.jobUrl)}
                                      target="_blank"
                                      rel="noreferrer"
                                      aria-label={`Open job posting for ${job.companyName}`}
                                      className="text-[var(--text-3)] hover:text-indigo-400 shrink-0"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <ExternalLink size={11} />
                                    </a>
                                  )}
                                </div>
                                <p className="caption text-[11px] text-[var(--text-2)] truncate mt-0.5">
                                  {job.role}
                                </p>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                {/* Quick Move Select */}
                                <div className="relative">
                                  <select
                                    value={col.key}
                                    onChange={(e) => moveJob(job.id, e.target.value)}
                                    aria-label="Move application"
                                    className="opacity-0 absolute inset-0 w-full h-full cursor-pointer z-10"
                                  >
                                    {COLUMNS.map((c) => (
                                      <option key={c.key} value={c.key}>
                                        Move to: {c.label}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    className="p-1 rounded text-[var(--text-3)] hover:text-indigo-400 hover:bg-white/[0.04] transition-colors"
                                    title="Move stage"
                                  >
                                    <ChevronDown size={13} />
                                  </button>
                                </div>

                                <div
                                  className="p-1 text-[var(--text-3)] hover:text-white rounded"
                                  title="Drag card"
                                >
                                  <GripVertical size={14} />
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-white/[0.04] text-[var(--text-2)] border border-[var(--border)] capitalize">
                                <span
                                  className="h-1.5 w-1.5 rounded-full"
                                  style={{ background: dotColor }}
                                />
                                {job.locationType?.toLowerCase() || "remote"}
                              </span>

                              {job.salary && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-300 border border-indigo-500/25">
                                  ₹ {job.salary}
                                </span>
                              )}

                              {job.tags?.slice(0, 2).map((t) => (
                                <span
                                  key={t.id}
                                  className="text-[10px] font-medium px-1.5 py-0.2 rounded border"
                                  style={{ borderColor: `${t.color}35`, color: t.color }}
                                >
                                  {t.name}
                                </span>
                              ))}
                            </div>

                            <div className="flex items-center justify-between pt-2 border-t border-white/[0.04] text-[11px] text-[var(--text-3)]">
                              <span className="inline-flex items-center gap-1">
                                <Clock size={11} />
                                <span>{job.appliedDate}</span>
                              </span>

                              {col.key === "INTERVIEW" && (
                                <button
                                  type="button"
                                  onClick={(e) => handleAddCalendar(e, job.id)}
                                  className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500 hover:text-black transition-colors"
                                  title="Add to Google Calendar"
                                >
                                  <CalendarPlus size={11} /> GCal
                                </button>
                              )}
                            </div>
                          </article>
                        );
                      })
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </main>
    </>
  );
}
