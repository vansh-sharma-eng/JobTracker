import { 
  MapPin, 
  CalendarDays, 
  Tag as TagIcon, 
  BellRing, 
  ExternalLink, 
  Paperclip, 
  Pencil, 
  Trash2, 
  Briefcase, 
  CalendarPlus,
  ChevronDown
} from "lucide-react";
import { safeHttpUrl } from "../utils/safeUrl";
import { getGoogleCalendarLink } from "../api/integrations";
import toast from "react-hot-toast";

const STATUS_OPTIONS = ["SAVED", "APPLIED", "INTERVIEW", "OFFER", "REJECTED"];
const label = (s) => s.charAt(0) + s.slice(1).toLowerCase();

const isFollowUpDue = (dateStr) => {
  if (!dateStr) return false;
  const soon = new Date();
  soon.setDate(soon.getDate() + 7);
  return new Date(dateStr) <= soon;
};

const handleCalendarSync = async (jobId) => {
  try {
    const { calendarUrl } = await getGoogleCalendarLink(jobId);
    if (calendarUrl) window.open(calendarUrl, "_blank", "noopener,noreferrer");
  } catch {
    toast.error("Could not generate calendar link");
  }
};

const StatusSelect = ({ job, onStatusChange }) => (
  <div className="relative inline-flex items-center group">
    <select
      value={job.status}
      onChange={(e) => onStatusChange(job.id, e.target.value)}
      aria-label={`Status for ${job.companyName}`}
      className={`badge badge-${job.status.toLowerCase()} appearance-none cursor-pointer pr-6 py-1 outline-none text-xs font-bold transition-all shadow-sm hover:brightness-110`}
    >
      {STATUS_OPTIONS.map((s) => (
        <option key={s} value={s} style={{ background: "#131b26", color: "#f0f6f5" }}>
          {label(s)}
        </option>
      ))}
    </select>
    <ChevronDown size={11} className="absolute right-2 text-current pointer-events-none opacity-60 group-hover:opacity-100" />
  </div>
);

const Company = ({ job }) => (
  <div className="flex items-center gap-3 min-w-0">
    <div 
      className="h-9 w-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 text-indigo-300 shadow-sm border border-indigo-500/20 bg-indigo-500/10"
    >
      {job.companyName?.charAt(0).toUpperCase() || "J"}
    </div>
    <div className="min-w-0">
      <div className="flex items-center gap-1.5">
        <span className="font-semibold text-white truncate text-xs sm:text-sm tracking-tight">
          {job.companyName}
        </span>
        {safeHttpUrl(job.jobUrl) && (
          <a 
            href={safeHttpUrl(job.jobUrl)} 
            target="_blank" 
            rel="noreferrer" 
            aria-label={`Open ${job.companyName} listing in new tab`}
            className="text-[var(--text-3)] hover:text-[#818cf8] shrink-0 transition-colors"
          >
            <ExternalLink size={12} />
          </a>
        )}
      </div>
      <p className="caption text-[11px] truncate text-[var(--text-2)]">{job.role}</p>
    </div>
  </div>
);

const Extras = ({ job }) => (
  <>
    {job.tags?.length > 0 && (
      <div className="flex flex-wrap gap-1.5 mt-1.5">
        {job.tags.map((t) => (
          <span 
            key={t.id} 
            className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md border" 
            style={{ 
              borderColor: `${t.color}35`, 
              color: t.color,
              background: `${t.color}12`
            }}
          >
            <TagIcon size={9} />{t.name}
          </span>
        ))}
      </div>
    )}
    {isFollowUpDue(job.followUpDate) && job.status !== "REJECTED" && (
      <div className="flex items-center gap-1.5 mt-1.5 text-[11px] font-semibold text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-md w-fit">
        <BellRing size={11} className="animate-pulse" /> 
        <span>Follow up due: {job.followUpDate}</span>
      </div>
    )}
  </>
);

const Actions = ({ job, onEdit, onDelete }) => (
  <div className="flex justify-end items-center gap-1">
    {job.status === "INTERVIEW" && (
      <button
        type="button"
        className="btn btn-ghost btn-icon btn-sm text-[#818cf8] hover:!bg-[#6366f1]/20 hover:!text-white"
        onClick={() => handleCalendarSync(job.id)}
        aria-label="Sync interview with Google Calendar"
        title="Add to Google Calendar"
      >
        <CalendarPlus size={15} />
      </button>
    )}
    <button 
      type="button"
      className="btn btn-ghost btn-icon btn-sm text-[var(--text-2)] hover:text-white" 
      onClick={() => onEdit(job)} 
      aria-label={`Edit ${job.companyName}`}
      title="Edit application"
    >
      <Pencil size={14} />
    </button>
    <button 
      type="button"
      className="btn btn-ghost btn-icon btn-sm text-[var(--text-2)] hover:!text-red-400 hover:!bg-red-500/10" 
      onClick={() => onDelete(job.id)} 
      aria-label={`Remove ${job.companyName}`}
      title="Delete application"
    >
      <Trash2 size={14} />
    </button>
  </div>
);

const JobSection = ({ jobs = [], onEdit, onDelete, onStatusChange, loading, onAdd }) => {
  if (loading) {
    return (
      <div className="p-5 space-y-3" aria-busy="true" aria-label="Loading applications">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="skeleton h-14 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (jobs.length === 0) {
    return (
      <div className="text-center py-16 px-6">
        <div className="mx-auto h-14 w-14 rounded-2xl flex items-center justify-center mb-4 bg-[var(--surface-3)] border border-[var(--border)] text-[var(--text-2)] shadow-inner">
          <Briefcase size={24} className="text-[#818cf8]" />
        </div>
        <h3 className="font-bold text-base text-white">No applications match your filter</h3>
        <p className="caption text-xs mt-1 mb-5 max-w-sm mx-auto text-[var(--text-3)]">
          Add a new application or clear your active search query and status filters.
        </p>
        {onAdd && (
          <button className="btn btn-primary btn-sm shadow-lg shadow-[#6366f1]/25" onClick={onAdd}>
            Add First Application
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      {/* Desktop & Tablet Table (>= 768px) */}
      <div className="table-wrap hidden md:block">
        <table className="table">
          <thead>
            <tr>
              <th className="w-[35%]">Company & Role</th>
              <th className="w-[18%]">Status</th>
              <th className="w-[12%]">Work Mode</th>
              <th className="w-[15%]">Timeline</th>
              <th className="w-[10%]">Compensation</th>
              <th className="w-[10%] text-right pr-4"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {jobs.map((job) => (
              <tr key={job.id} className="group">
                <td className="max-w-[340px]">
                  <Company job={job} />
                  <Extras job={job} />
                </td>
                <td>
                  <StatusSelect job={job} onStatusChange={onStatusChange} />
                </td>
                <td>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold capitalize text-[var(--text-2)] px-2 py-0.5 rounded-md bg-white/[0.04] border border-[var(--border)]">
                    <span 
                      className={`h-1.5 w-1.5 rounded-full ${
                        job.locationType === "REMOTE" ? "bg-[#34d399]" :
                        job.locationType === "HYBRID" ? "bg-amber-400" : "bg-sky-400"
                      }`} 
                    />
                    {job.locationType?.toLowerCase() || "remote"}
                  </span>
                </td>
                <td>
                  <div className="flex items-center gap-2 text-xs text-[var(--text-2)]">
                    <CalendarDays size={13} className="text-[var(--text-3)]" />
                    <span>{job.appliedDate}</span>
                    {job.attachments?.length > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.2 rounded bg-[#6366f1]/15 text-[#c7d2fe] border border-[#6366f1]/30">
                        <Paperclip size={10} /> {job.attachments.length}
                      </span>
                    )}
                  </div>
                </td>
                <td>
                  <span className="text-xs font-semibold text-white">
                    {job.salary ? `₹ ${job.salary}` : <span className="text-[var(--text-3)]">—</span>}
                  </span>
                </td>
                <td className="pr-4">
                  <Actions job={job} onEdit={onEdit} onDelete={onDelete} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Card List (< 768px) */}
      <ul className="md:hidden divide-y divide-[var(--border)]" aria-label="Mobile application list">
        {jobs.map((job) => (
          <li key={job.id} className="p-4 space-y-3 bg-[var(--surface)] hover:bg-[var(--surface-2)] transition-colors">
            <div className="flex items-start justify-between gap-3">
              <Company job={job} />
              <StatusSelect job={job} onStatusChange={onStatusChange} />
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-[var(--text-2)]">
              <span className="inline-flex items-center gap-1 capitalize px-2 py-0.5 rounded bg-white/[0.04]">
                <MapPin size={11} className="text-[#818cf8]" />
                {job.locationType?.toLowerCase()}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/[0.04]">
                <CalendarDays size={11} className="text-amber-400" />
                {job.appliedDate}
              </span>
              {job.salary && (
                <span className="font-semibold text-emerald-400 px-2 py-0.5 rounded bg-emerald-500/10">
                  ₹ {job.salary}
                </span>
              )}
            </div>

            <Extras job={job} />

            <div className="pt-2 border-t border-[var(--border)] flex items-center justify-between">
              <span className="caption text-[11px]">
                {job.source ? `Via ${job.source}` : "Direct application"}
              </span>
              <Actions job={job} onEdit={onEdit} onDelete={onDelete} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
};

export default JobSection;
