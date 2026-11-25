import usePersistentState from "../../utils/usePersistentState";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { notifyAiSource } from "../../utils/aiHelpers";
import { Wand2, PlusCircle, Building2, Briefcase, DollarSign, Globe, Check } from "lucide-react";
import { extractJob } from "../../api/ai";
import { createJob } from "../../api/jobs";

export default function SmartParserTab() {
  const navigate = useNavigate();
  const [rawJobText, setRawJobText] = usePersistentState("rawJob", "");
  const [parseLoading, setParseLoading] = useState(false);
  const [parseResult, setParseResult] = useState(null);
  const [savingJob, setSavingJob] = useState(false);

  const handleExtractJob = async (e) => {
    e.preventDefault();
    setParseLoading(true);
    try {
      const res = await extractJob({ content: rawJobText });
      setParseResult(res);
      notifyAiSource(res, "Job posting parsed successfully!");
    } catch {
      toast.error("Parsing failed");
    } finally {
      setParseLoading(false);
    }
  };

  const handleSaveParsedJob = async () => {
    if (!parseResult) return;
    if (!parseResult.companyName?.trim() || !parseResult.role?.trim()) {
      toast.error("Company and role could not be detected - paste more of the posting text.");
      return;
    }
    setSavingJob(true);
    try {
      await createJob({
        companyName: parseResult.companyName,
        role: parseResult.role,
        locationType: parseResult.locationType || "ONSITE",
        salary: parseResult.salary,
        source: parseResult.source || "AI Smart Parser",
        jobUrl: parseResult.jobUrl,
        notes: parseResult.summary,
        appliedDate: new Date().toISOString().slice(0, 10),
        status: "SAVED",
        tags: parseResult.extractedSkills?.slice(0, 4) || [],
      });
      toast.success("Application saved to your Kanban pipeline!");
      navigate("/kanban");
    } catch {
      toast.error("Could not save application");
    } finally {
      setSavingJob(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Input Form */}
      <div className="lg:col-span-5 space-y-4">
        <form onSubmit={handleExtractJob} className="card p-5 space-y-4 bg-[var(--surface)] border-[var(--border)] shadow-xl">
          <div className="flex items-center gap-2 pb-2 border-b border-[var(--border)]">
            <Wand2 size={16} className="text-indigo-400" />
            <h3 className="font-bold text-sm text-white">1-Click Job Parser</h3>
          </div>

          <p className="caption text-xs text-[var(--text-3)] leading-relaxed">
            Paste raw text from a LinkedIn posting, recruiter email, or career portal. The parser will extract the company, position, salary range, and technical skills automatically.
          </p>

          <textarea
            value={rawJobText}
            onChange={(e) => setRawJobText(e.target.value)}
            rows={10}
            placeholder="Paste raw job description or email text here..."
            className="input font-mono text-xs leading-relaxed"
            required
          />

          <button
            type="submit"
            disabled={parseLoading}
            className="btn btn-primary w-full !h-11 text-xs font-bold shadow-lg shadow-indigo-500/25"
          >
            {parseLoading ? (
              <span className="inline-flex items-center gap-2">
                <span className="spinner" /> Extracting Structured Data...
              </span>
            ) : (
              <span className="inline-flex items-center gap-2">
                <Wand2 size={15} /> Extract Job Details
              </span>
            )}
          </button>
        </form>
      </div>

      {/* Right Extracted View */}
      <div className="lg:col-span-7 space-y-4">
        {parseResult ? (
          <div className="card p-6 space-y-5 modal-in bg-[var(--surface)] border-[var(--border)] shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
              <h3 className="font-bold text-sm text-white flex items-center gap-2">
                <Check size={16} className="text-emerald-400" /> Structured Job Card
              </h3>
              <span className="badge badge-applied font-bold text-xs uppercase">
                {parseResult.locationType || "REMOTE"}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[var(--surface-2)] border border-[var(--border)]">
                <span className="caption block text-[10px] text-[var(--text-3)] uppercase font-bold tracking-wider">
                  Company
                </span>
                <span className="font-bold text-sm text-white mt-0.5 block truncate">
                  {parseResult.companyName || "Unknown"}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--surface-2)] border border-[var(--border)]">
                <span className="caption block text-[10px] text-[var(--text-3)] uppercase font-bold tracking-wider">
                  Role Title
                </span>
                <span className="font-bold text-sm text-white mt-0.5 block truncate">
                  {parseResult.role || "Unknown"}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--surface-2)] border border-[var(--border)]">
                <span className="caption block text-[10px] text-[var(--text-3)] uppercase font-bold tracking-wider">
                  Compensation
                </span>
                <span className="font-bold text-sm text-emerald-400 mt-0.5 block">
                  {parseResult.salary || "Not Specified"}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--surface-2)] border border-[var(--border)]">
                <span className="caption block text-[10px] text-[var(--text-3)] uppercase font-bold tracking-wider">
                  Source / Portal
                </span>
                <span className="font-bold text-sm text-sky-400 mt-0.5 block">
                  {parseResult.source || "AI Smart Parser"}
                </span>
              </div>
            </div>

            {/* Extracted Skills */}
            {parseResult.extractedSkills?.length > 0 && (
              <div>
                <span className="caption block mb-2 text-xs font-bold text-white uppercase tracking-wider">
                  Extracted Core Skills:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {parseResult.extractedSkills.map((sk, idx) => (
                    <span key={idx} className="badge badge-interview text-xs font-semibold">
                      {sk}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {parseResult.summary && (
              <div className="p-3.5 rounded-xl bg-black/40 border border-white/5 text-xs text-zinc-300 leading-relaxed">
                <span className="caption block text-[10px] text-[var(--text-3)] uppercase font-bold mb-1">
                  Summary Notes:
                </span>
                {parseResult.summary}
              </div>
            )}

            <div className="pt-2">
              <button
                type="button"
                onClick={handleSaveParsedJob}
                disabled={savingJob}
                className="btn btn-primary w-full !h-11 text-xs font-bold shadow-lg shadow-indigo-500/25"
              >
                {savingJob ? (
                  <span className="inline-flex items-center gap-2">
                    <span className="spinner" /> Adding to Pipeline...
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2">
                    <PlusCircle size={15} /> Save Directly to Applications Board
                  </span>
                )}
              </button>
            </div>
          </div>
        ) : (
          <div className="card p-12 text-center text-[var(--text-3)] space-y-3 border-dashed">
            <div className="h-12 w-12 rounded-2xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center mx-auto">
              <Wand2 size={24} />
            </div>
            <h3 className="font-bold text-sm text-white">No Job Extracted Yet</h3>
            <p className="caption max-w-sm mx-auto text-xs text-[var(--text-2)]">
              Paste recruiter messages or job descriptions on the left to extract clean company and role data in one click.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
