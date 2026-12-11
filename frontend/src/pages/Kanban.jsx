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
  ChevronDown,
  AlertTriangle
} from "lucide-react";
import Header from "../components/Header";
import TagChip, { TagOverflowChip } from "../components/TagChip";
import { fetchJobs, updateJobStatus } from "../api/jobs";
import { getGoogleCalendarLink } from "../api/integrations";
import { useReminders } from "../context/useReminders";

const COLUMNS = [
  {
    key: "SAVED",
    label: "Saved",
    icon: Bookmark,
    color: "#94a3b8",
    border: "border-slate-500/20",
    badge: "bg-slate-500/15 text-slate-300"
  },
  {
    key: "APPLIED",
    label: "Applied",
    icon: Send,
    color: "#38bdf8",
    border: "border-sky-500/20",
    badge: "bg-sky-500/15 text-sky-300"
  },
  {
    key: "INTERVIEW",
    label: "Interview",
    icon: MessageSquare,
    color: "#fbbf24",
    border: "border-amber-500/20",
    badge: "bg-amber-500/15 text-amber-300"
  },
  {
    key: "OFFER",
    label: "Offer",
    icon: Trophy,
    color: "#34d399",
    border: "border-emerald-500/20",
    badge: "bg-emerald-500/15 text-emerald-300"
  },
  {
    key: "REJECTED",
    label: "Rejected",
    icon: XCircle,
    color: "#f87171",
    border: "border-red-500/20",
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
  REMOTE: "#34d399",
  HYBRID: "#fbbf24",
  ONSITE: "#38bdf8",
  "ON-SITE": "#38bdf8",
};

export default function Kanban() {
  const { refreshReminders } = useReminders();
  const [board, setBoard] = useState(EMPTY_BOARD);
  const [loading, setLoading] = useState(true);
  const [draggedJobId, setDraggedJobId] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);
  const [openMenu, setOpenMenu] = useState(null);
  const [pendingReverseMove, setPendingReverseMove] = useState(null);

  useEffect(() => {
    if (!openMenu) return;
    const closeMenu = () => setOpenMenu(null);
    window.addEventListener("click", closeMenu);
    window.addEventListener("scroll", closeMenu, true);
    return () => {
      window.removeEventListener("click", closeMenu);
      window.removeEventListener("scroll", closeMenu, true);
    };
  }, [openMenu]);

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

  const executeMove = async (jobId, sourceStatus, targetStatus, jobToMove) => {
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
      refreshReminders();
    } catch {
      toast.error("Failed to update status");
      setBoard(previousBoard);
    }
  };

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

    const sourceIndex = COLUMNS.findIndex((c) => c.key === sourceStatus);
    const targetIndex = COLUMNS.findIndex((c) => c.key === targetStatus);

    if (sourceIndex !== -1 && targetIndex !== -1 && targetIndex < sourceIndex) {
      setPendingReverseMove({
        jobId,
        sourceStatus,
        targetStatus,
        jobToMove,
        sourceLabel: COLUMNS[sourceIndex].label,
        targetLabel: COLUMNS[targetIndex].label,
      });
      return;
    }

    await executeMove(jobId, sourceStatus, targetStatus, jobToMove);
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
        title="Kanban Board"
        subtitle="Drag cards between columns to update application status"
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
          <div className="flex xl:grid xl:grid-cols-5 gap-4 overflow-x-auto pb-4 snap-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {COLUMNS.map((col) => {
              const items = board[col.key] || [];
              const Icon = col.icon;
              const isOver = dragOverCol === col.key;

              return (
                <section
                  key={col.key}
                  aria-label={`${col.label} stage column`}
                  className={`min-w-[300px] sm:min-w-[320px] xl:min-w-0 flex-1 flex flex-col rounded-xl bg-[var(--surface)] border ${
                    isOver ? "border-emerald-400/70 shadow-xl" : col.border
                  } shadow-lg shadow-black/30 overflow-hidden snap-start transition-all duration-200`}
                  onDragOver={(e) => handleDragOver(e, col.key)}
                  onDragLeave={(e) => handleDragLeave(e, col.key)}
                  onDrop={(e) => handleDrop(e, col.key)}
                >
                  {/* Column Header */}
                  <div
                    className="p-3.5 flex items-center justify-between border-b border-[var(--border)] bg-[var(--sidebar)]"
                    style={{ borderTop: `2.5px solid ${col.color}` }}
                  >
                    <div className="flex items-center gap-2">
                      <Icon size={15} style={{ color: col.color }} />
                      <h2 className="font-semibold text-[13px] text-white">
                        {col.label}
                      </h2>
                    </div>
                    <span className={`font-mono-human text-[11px] font-semibold px-2 py-0.5 rounded-full tabular-nums ${col.badge}`}>
                      {items.length}
                    </span>
                  </div>

                  {/* Column Drop Area */}
                  <div
                    className={`p-3 flex-1 flex flex-col gap-2.5 overflow-y-auto max-h-[calc(100vh-210px)] min-h-[220px] transition-colors duration-150 ${isOver ? "bg-emerald-500/[0.06]" : ""
                      }`}
                  >
                    {items.length === 0 ? (
                      <div className={`flex-1 flex flex-col items-center justify-center p-6 text-center border-2 border-dashed ${isOver ? "border-emerald-400/60 bg-emerald-500/5" : "border-[var(--border)]"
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
                            className={`card p-3.5 flex flex-col gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] transition-all cursor-grab active:cursor-grabbing hover:border-[var(--border-strong)] hover:shadow-md ${isDragging
                                ? "opacity-40 scale-95 border-dashed border-emerald-400 rotate-1 shadow-2xl"
                                : ""
                              }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex items-start gap-1.5">
                                  <h3 className="font-bold text-white text-xs sm:text-sm leading-tight line-clamp-2 break-words">
                                    {job.companyName}
                                  </h3>
                                  {safeHttpUrl(job.jobUrl) && (
                                    <a
                                      href={safeHttpUrl(job.jobUrl)}
                                      target="_blank"
                                      rel="noreferrer"
                                      aria-label={`Open job posting for ${job.companyName}`}
                                      className="text-[var(--text-3)] hover:text-emerald-300 shrink-0 mt-0.5"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <ExternalLink size={11} />
                                    </a>
                                  )}
                                </div>
                                <p className="caption text-[11px] text-[var(--text-2)] line-clamp-2 mt-0.5">
                                  {job.role}
                                </p>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                {/* Quick Move Button */}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (openMenu?.jobId === job.id) {
                                      setOpenMenu(null);
                                    } else {
                                      const rect = e.currentTarget.getBoundingClientRect();
                                      const menuWidth = 160;
                                      const left = Math.min(rect.left, window.innerWidth - menuWidth - 12);
                                      setOpenMenu({
                                        jobId: job.id,
                                        colKey: col.key,
                                        top: rect.bottom + 6,
                                        left,
                                      });
                                    }
                                  }}
                                  aria-label="Move application"
                                  aria-expanded={openMenu?.jobId === job.id}
                                  className={`p-1 rounded transition-colors ${
                                    openMenu?.jobId === job.id
                                      ? "text-emerald-300 bg-[var(--active-bg)]"
                                      : "text-[var(--text-3)] hover:text-emerald-300 hover:bg-[var(--surface-2)]"
                                  }`}
                                  title="Move stage"
                                >
                                  <ChevronDown size={13} />
                                </button>

                                <div
                                  className="p-1 text-[var(--text-3)] hover:text-[var(--hover-text)] rounded"
                                  title="Drag card"
                                >
                                  <GripVertical size={14} />
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[var(--surface-2)] text-[var(--text-2)] border border-[var(--border)] capitalize">
                                <span
                                  className="h-1.5 w-1.5 rounded-full"
                                  style={{ background: dotColor }}
                                />
                                {job.locationType?.toLowerCase() || "remote"}
                              </span>

                              {job.salary && (
                                <span className="font-mono-human text-[10px] font-semibold px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                                  ₹ {job.salary}
                                </span>
                              )}
                            </div>

                            {job.tags?.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                {job.tags.slice(0, 3).map((t) => (
                                  <TagChip key={t.id} tag={t} />
                                ))}
                                <TagOverflowChip
                                  count={job.tags.length - 3}
                                  names={job.tags.slice(3).map((t) => t.name)}
                                />
                              </div>
                            )}

                            <div className="flex items-center justify-between pt-2 border-t border-[var(--border)] text-[11px] text-[var(--text-3)]">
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

      {/* Floating Quick Move Menu */}
      {openMenu && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{ top: openMenu.top, left: openMenu.left }}
          className="notif-drop-in fixed w-40 rounded-xl bg-[var(--surface-2)] border border-[var(--border-strong)] p-1.5 shadow-2xl z-50"
        >
          <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-3)]">
            Move to
          </p>
          {COLUMNS.map((c) => {
            const ColIcon = c.icon;
            const isCurrent = c.key === openMenu.colKey;
            return (
              <button
                key={c.key}
                type="button"
                disabled={isCurrent}
                onClick={() => {
                  const targetId = openMenu.jobId;
                  setOpenMenu(null);
                  moveJob(targetId, c.key);
                }}
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs text-left transition-colors ${
                  isCurrent
                    ? "bg-[var(--active-bg)] text-white font-semibold cursor-default"
                    : "text-[var(--text-2)] hover:text-[var(--hover-text)] hover:bg-[var(--hover-bg)] cursor-pointer"
                }`}
              >
                <ColIcon size={13} style={{ color: c.color }} />
                <span className="flex-1">{c.label}</span>
                {isCurrent && (
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ background: c.color }}
                  />
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Reverse Move Confirmation Modal */}
      {pendingReverseMove && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setPendingReverseMove(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reverse-move-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[var(--surface-2)] border border-[var(--border-strong)] p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                <AlertTriangle size={20} />
              </div>
              <div className="min-w-0">
                <h3 id="reverse-move-title" className="text-sm font-semibold text-white">
                  Confirm reverse move
                </h3>
                <p className="text-xs text-[var(--text-2)] mt-1 leading-relaxed">
                  Are you sure you want to move{" "}
                  <span className="font-semibold text-white">
                    {pendingReverseMove.jobToMove.companyName}
                  </span>{" "}
                  back from{" "}
                  <span className="font-semibold text-amber-300">
                    {pendingReverseMove.sourceLabel}
                  </span>{" "}
                  to{" "}
                  <span className="font-semibold text-emerald-300">
                    {pendingReverseMove.targetLabel}
                  </span>
                  ?
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={() => setPendingReverseMove(null)}
                className="btn btn-ghost btn-sm text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const move = pendingReverseMove;
                  setPendingReverseMove(null);
                  executeMove(move.jobId, move.sourceStatus, move.targetStatus, move.jobToMove);
                }}
                className="btn btn-primary btn-sm text-xs font-semibold"
              >
                OK, Move Back
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
