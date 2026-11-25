import toast from "react-hot-toast";
import { useState, useEffect } from "react";
import { 
  X, 
  Paperclip, 
  Trash2, 
  ChevronDown, 
  UploadCloud, 
  Building2, 
  Briefcase, 
  Calendar, 
  MapPin, 
  DollarSign, 
  Globe, 
  Tag as TagIcon, 
  FileText,
  Clock
} from "lucide-react";
import { uploadAttachment, deleteAttachment, downloadAttachment } from "../api/jobs";

const MAX_FILE_MB = 5;

const toISO = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const today = () => toISO(new Date());
const inDays = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return toISO(d);
};

const LOCATIONS = [
  { value: "REMOTE", label: "Remote" },
  { value: "HYBRID", label: "Hybrid" },
  { value: "ONSITE", label: "On-site" },
];

const SOURCES = ["LinkedIn", "Referral", "Company website", "Naukri", "Indeed", "Wellfound", "Other"];

const emptyForm = () => ({
  companyName: "",
  role: "",
  locationType: "REMOTE",
  salary: "",
  appliedDate: today(),
  status: "APPLIED",
  source: "",
  jobUrl: "",
  notes: "",
  followUpDate: "",
  tags: "",
});

export default function AddJobModal({ onClose, onSave, job }) {
  const isEditing = !!job;

  const [form, setForm] = useState(() =>
    isEditing
      ? {
          companyName: job.companyName || "",
          role: job.role || "",
          locationType: job.locationType || "REMOTE",
          salary: job.salary || "",
          appliedDate: job.appliedDate || today(),
          status: job.status || "APPLIED",
          source: job.source || "",
          jobUrl: job.jobUrl || "",
          notes: job.notes || "",
          followUpDate: job.followUpDate || "",
          tags: (job.tags || []).map((t) => t.name).join(", "),
        }
      : emptyForm()
  );
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [attachments, setAttachments] = useState(job?.attachments || []);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);

  const [showMore, setShowMore] = useState(
    isEditing &&
      !!(
        job.salary ||
        job.source ||
        job.jobUrl ||
        job.notes ||
        job.followUpDate ||
        job.tags?.length ||
        job.attachments?.length ||
        job.status !== "APPLIED"
      )
  );

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const set = (name, value) => {
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((e) => ({ ...e, [name]: "" }));
  };
  const handleChange = (e) => set(e.target.name, e.target.value);

  const validate = () => {
    const newErrors = {};
    if (!form.companyName.trim()) newErrors.companyName = "Company name is required";
    if (!form.role.trim()) newErrors.role = "Role is required";
    if (!form.appliedDate) newErrors.appliedDate = "Applied date is required";
    return newErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSaving(true);
    try {
      const payload = {
        companyName: form.companyName.trim(),
        role: form.role.trim(),
        locationType: form.locationType,
        salary: form.salary || null,
        appliedDate: form.appliedDate,
        status: form.status,
        source: form.source || null,
        jobUrl: form.jobUrl || null,
        notes: form.notes || null,
        followUpDate: form.followUpDate || null,
        tags: form.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      };

      await onSave(payload, job?.id);
      toast.success(isEditing ? "Application updated" : "Application saved");
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const uploadFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length || !job?.id) return;
    setUploading(true);
    for (const file of files) {
      if (file.size > MAX_FILE_MB * 1024 * 1024) {
        toast.error(`${file.name} is larger than ${MAX_FILE_MB} MB`);
        continue;
      }
      try {
        const attachment = await uploadAttachment(job.id, file, "OTHER");
        setAttachments((prev) => [...prev, attachment]);
        toast.success(`${file.name} uploaded`);
      } catch {
        toast.error(`Upload failed: ${file.name}`);
      }
    }
    setUploading(false);
  };

  const handleFileUpload = (e) => {
    uploadFiles(e.target.files);
    e.target.value = "";
  };

  const onDragOver = (e) => {
    e.preventDefault();
    setDragging(true);
  };
  const onDragLeave = (e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false);
  };
  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    uploadFiles(e.dataTransfer.files);
  };

  const handleDeleteAttachment = async (attachmentId) => {
    try {
      await deleteAttachment(job.id, attachmentId);
      setAttachments((prev) => prev.filter((a) => a.id !== attachmentId));
      toast.success("File removed");
    } catch {
      toast.error("Could not remove file");
    }
  };

  const handleDownloadAttachment = async (attachment) => {
    try {
      const blob = await downloadAttachment(job.id, attachment.id);
      const url = window.URL.createObjectURL(new Blob([blob]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", attachment.fileName);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      toast.error("Could not download file");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? "Edit application" : "Add application"}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => e.preventDefault()}
    >
      <form
        onSubmit={handleSubmit}
        className="card modal-in flex flex-col w-full max-w-lg max-h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-4rem)] overflow-hidden bg-[#0e141d] border-[var(--border-strong)] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4.5 border-b border-[var(--border)] bg-[#121924]">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-[#6366f1]/15 border border-[#6366f1]/30 flex items-center justify-center text-[#818cf8]">
              <Briefcase size={16} />
            </div>
            <div>
              <h2 className="text-base font-bold text-white leading-tight">
                {isEditing ? "Update Job Application" : "Record New Job Application"}
              </h2>
              <p className="caption text-[11px] text-[var(--text-3)]">
                {isEditing ? `Editing ID: #${job.id}` : "Track details, timelines, and interview prep"}
              </p>
            </div>
          </div>
          <button 
            type="button" 
            onClick={onClose} 
            className="btn btn-ghost btn-icon btn-sm text-[var(--text-2)] hover:text-white" 
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4.5">
          {/* Company Name */}
          <div>
            <label className="label text-xs flex items-center gap-1.5" htmlFor="companyName">
              <Building2 size={13} className="text-[#818cf8]" />
              Company Name <span className="text-red-400">*</span>
            </label>
            <input
              id="companyName"
              name="companyName"
              value={form.companyName}
              onChange={handleChange}
              placeholder="e.g. Google, Stripe, Datadog..."
              className="input font-medium"
              aria-invalid={!!errors.companyName}
              autoFocus
            />
            {errors.companyName && <p className="err">{errors.companyName}</p>}
          </div>

          {/* Job Role */}
          <div>
            <label className="label text-xs flex items-center gap-1.5" htmlFor="role">
              <Briefcase size={13} className="text-[#818cf8]" />
              Role / Position <span className="text-red-400">*</span>
            </label>
            <input
              id="role"
              name="role"
              value={form.role}
              onChange={handleChange}
              placeholder="e.g. Full Stack Engineer, Product Designer..."
              className="input font-medium"
              aria-invalid={!!errors.role}
            />
            {errors.role && <p className="err">{errors.role}</p>}
          </div>

          {/* Work Mode & Applied Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <span className="label text-xs flex items-center gap-1.5" id="loc-label">
                <MapPin size={13} className="text-[#818cf8]" />
                Work Location
              </span>
              <div className="seg w-full" role="radiogroup" aria-labelledby="loc-label">
                {LOCATIONS.map((l) => (
                  <button
                    key={l.value}
                    type="button"
                    role="radio"
                    aria-checked={form.locationType === l.value}
                    aria-selected={form.locationType === l.value}
                    onClick={() => set("locationType", l.value)}
                    className="flex-1 justify-center !py-1.5 !text-xs font-semibold"
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="label text-xs flex items-center gap-1.5" htmlFor="appliedDate">
                <Calendar size={13} className="text-[#818cf8]" />
                Applied On <span className="text-red-400">*</span>
              </label>
              <input
                id="appliedDate"
                type="date"
                name="appliedDate"
                value={form.appliedDate}
                onChange={handleChange}
                className="input text-xs"
                aria-invalid={!!errors.appliedDate}
              />
              {errors.appliedDate && <p className="err">{errors.appliedDate}</p>}
            </div>
          </div>

          {/* Collapsible toggle */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowMore((v) => !v)}
              aria-expanded={showMore}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#818cf8] hover:underline py-1"
            >
              <ChevronDown 
                size={14} 
                className={`transition-transform duration-200 ${showMore ? "rotate-180" : ""}`} 
              />
              {showMore ? "Hide additional details" : "Add more details (Salary, Status, Source, Files...)"}
            </button>
          </div>

          {/* Optional Expanded Fields */}
          {showMore && (
            <div className="space-y-4 pt-2 border-t border-[var(--border)] modal-in">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label text-xs" htmlFor="status">Application Stage</label>
                  <select 
                    id="status" 
                    name="status" 
                    value={form.status} 
                    onChange={handleChange} 
                    className="input text-xs font-semibold"
                  >
                    <option value="SAVED">Saved (Bookmark)</option>
                    <option value="APPLIED">Applied</option>
                    <option value="INTERVIEW">Interview Scheduled</option>
                    <option value="OFFER">Offer Received 🎉</option>
                    <option value="REJECTED">Rejected</option>
                  </select>
                </div>

                <div>
                  <label className="label text-xs flex items-center gap-1" htmlFor="salary">
                    <DollarSign size={13} className="text-[#818cf8]" /> Compensation / Salary
                  </label>
                  <input 
                    id="salary" 
                    name="salary" 
                    value={form.salary} 
                    onChange={handleChange} 
                    placeholder="e.g. 24 LPA or $140,000" 
                    className="input text-xs" 
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label text-xs flex items-center gap-1" htmlFor="source">
                    <Globe size={13} className="text-sky-400" /> Lead Source
                  </label>
                  <input
                    id="source"
                    name="source"
                    list="source-options"
                    value={form.source}
                    onChange={handleChange}
                    placeholder="LinkedIn, Referral..."
                    className="input text-xs"
                  />
                  <datalist id="source-options">
                    {SOURCES.map((s) => <option key={s} value={s} />)}
                  </datalist>
                </div>

                <div>
                  <label className="label text-xs flex items-center gap-1" htmlFor="followUpDate">
                    <Clock size={13} className="text-amber-400" /> Follow-up Reminder
                  </label>
                  <div className="flex gap-1.5">
                    <input 
                      id="followUpDate" 
                      type="date" 
                      name="followUpDate" 
                      value={form.followUpDate} 
                      onChange={handleChange} 
                      className="input text-xs" 
                    />
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm shrink-0 border border-[var(--border)] font-bold text-amber-400"
                      onClick={() => set("followUpDate", inDays(7))}
                      title="Set follow-up to 7 days from today"
                    >
                      +7d
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="label text-xs" htmlFor="jobUrl">Job Posting URL</label>
                <input 
                  id="jobUrl" 
                  name="jobUrl" 
                  value={form.jobUrl} 
                  onChange={handleChange} 
                  placeholder="https://company.com/careers/..." 
                  className="input text-xs" 
                />
              </div>

              <div>
                <label className="label text-xs flex items-center gap-1" htmlFor="tags">
                  <TagIcon size={13} className="text-[#818cf8]" /> Tags (comma-separated)
                </label>
                <input 
                  id="tags" 
                  name="tags" 
                  value={form.tags} 
                  onChange={handleChange} 
                  placeholder="e.g. dream-job, referral, remote" 
                  className="input text-xs" 
                />
              </div>

              <div>
                <label className="label text-xs flex items-center gap-1" htmlFor="notes">
                  <FileText size={13} className="text-[#818cf8]" /> Personal Notes & Interview Context
                </label>
                <textarea
                  id="notes"
                  name="notes"
                  value={form.notes}
                  onChange={handleChange}
                  rows={3}
                  placeholder="Recruiter contact, rounds scheduled, prep notes..."
                  className="input text-xs"
                />
              </div>

              {/* Attachments Section */}
              {isEditing && (
                <div className="pt-3 border-t border-[var(--border)]">
                  <div className="flex items-center justify-between mb-2">
                    <span className="label text-xs !mb-0 flex items-center gap-1">
                      <Paperclip size={13} /> Attached Resumes & Documents
                    </span>
                    <span className="caption text-[11px] text-[var(--text-3)]">Max 5 MB each</span>
                  </div>

                  {attachments.length > 0 && (
                    <div className="flex flex-col gap-1.5 mb-3">
                      {attachments.map((a) => (
                        <div
                          key={a.id}
                          className="flex items-center justify-between rounded-lg px-3 py-2 text-xs bg-[var(--surface-2)] border border-[var(--border)]"
                        >
                          <button
                            type="button"
                            onClick={() => handleDownloadAttachment(a)}
                            className="flex items-center gap-2 truncate text-left text-[#c7d2fe] hover:underline font-medium"
                          >
                            <Paperclip size={13} /> {a.fileName}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteAttachment(a.id)}
                            className="text-red-400 hover:text-red-300 p-1"
                            aria-label={`Remove ${a.fileName}`}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <label
                    onDragOver={onDragOver}
                    onDragLeave={onDragLeave}
                    onDrop={onDrop}
                    className="flex flex-col items-center justify-center gap-1 rounded-xl px-4 py-5 text-center cursor-pointer transition-all border-dashed border-2 hover:border-[#6366f1]"
                    style={{
                      borderColor: dragging ? "var(--accent)" : "var(--border-strong)",
                      background: dragging ? "var(--accent-soft)" : "rgba(255, 255, 255, 0.02)",
                    }}
                  >
                    {uploading ? (
                      <span className="spinner" aria-hidden="true" />
                    ) : (
                      <UploadCloud size={22} className="text-[#818cf8]" aria-hidden="true" />
                    )}
                    <span className="text-xs font-semibold text-white">
                      {uploading ? "Uploading attachment..." : dragging ? "Drop files to attach" : "Click to browse or drag & drop"}
                    </span>
                    <span className="caption text-[10px] text-[var(--text-3)]">
                      PDF, DOCX, TXT · Maximum 5 MB
                    </span>
                    <input type="file" multiple className="sr-only" onChange={handleFileUpload} disabled={uploading} />
                  </label>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Sticky Footer */}
        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-[var(--border)] bg-[#121924]">
          <button type="button" onClick={onClose} className="btn btn-ghost btn-sm">
            Cancel
          </button>
          <button 
            type="submit" 
            disabled={saving} 
            className="btn btn-primary btn-sm shadow-md shadow-[#6366f1]/25 px-5"
          >
            {saving && <span className="spinner" aria-hidden="true" />}
            {saving ? "Saving..." : isEditing ? "Update Application" : "Save Application"}
          </button>
        </div>
      </form>
    </div>
  );
}
