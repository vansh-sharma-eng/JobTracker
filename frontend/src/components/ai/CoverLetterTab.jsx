import usePersistentState from "../../utils/usePersistentState";
import { useState } from "react";
import toast from "react-hot-toast";
import { Wand2, FileText, Copy, Download, Building2, Briefcase, Sparkles } from "lucide-react";
import { generateCoverLetter } from "../../api/ai";
import { copyToClipboard, downloadTextFile, notifyAiSource } from "../../utils/aiHelpers";

export default function CoverLetterTab() {
  const [coverCompany, setCoverCompany] = usePersistentState("coverCompany", "");
  const [coverRole, setCoverRole] = usePersistentState("coverRole", "");
  const [coverTone, setCoverTone] = usePersistentState("coverTone", "Professional & Confident");
  const [coverBg, setCoverBg] = usePersistentState("coverBg", "");
  const [coverJd, setCoverJd] = usePersistentState("coverJd", "");
  const [coverLoading, setCoverLoading] = useState(false);
  const [coverResult, setCoverResult] = useState(null);

  const handleGenerateCover = async (e) => {
    e.preventDefault();
    setCoverLoading(true);
    try {
      const res = await generateCoverLetter({
        companyName: coverCompany,
        role: coverRole,
        tone: coverTone,
        jobDescription: coverJd,
        userBackground: coverBg,
      });
      setCoverResult(res);
      notifyAiSource(res, "Tailored cover letter generated!");
    } catch {
      toast.error("Cover letter generation failed");
    } finally {
      setCoverLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Form */}
      <div className="lg:col-span-5 space-y-4">
        <form onSubmit={handleGenerateCover} className="card p-5 space-y-4 bg-[var(--surface)] border-[var(--border)] shadow-xl">
          <div className="flex items-center gap-2 pb-2 border-b border-[var(--border)]">
            <Wand2 size={16} className="text-indigo-400" />
            <h3 className="font-bold text-sm text-white">Cover Letter Parameters</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label text-xs">Company Name <span className="text-red-400">*</span></label>
              <input
                type="text"
                value={coverCompany}
                onChange={(e) => setCoverCompany(e.target.value)}
                required
                placeholder="e.g. Netflix"
                className="input text-xs"
              />
            </div>
            <div>
              <label className="label text-xs">Target Position <span className="text-red-400">*</span></label>
              <input
                type="text"
                value={coverRole}
                onChange={(e) => setCoverRole(e.target.value)}
                required
                placeholder="e.g. Full Stack Engineer"
                className="input text-xs"
              />
            </div>
          </div>

          <div>
            <label className="label text-xs">Desired Writing Tone</label>
            <select
              value={coverTone}
              onChange={(e) => setCoverTone(e.target.value)}
              className="input text-xs font-semibold"
            >
              <option value="Professional & Confident">Professional & Confident</option>
              <option value="Enthusiastic & High Energy">Enthusiastic & High Energy</option>
              <option value="Modern & Direct">Modern & Direct (Startup style)</option>
            </select>
          </div>

          <div>
            <label className="label text-xs">Your Standout Experience / Projects</label>
            <textarea
              value={coverBg}
              onChange={(e) => setCoverBg(e.target.value)}
              rows={4}
              placeholder="e.g. Built microservices handling 10k req/s, React 19 apps, led full-stack graduation capstone..."
              className="input text-xs leading-relaxed"
            />
          </div>

          <div>
            <label className="label text-xs">Job Description (Optional Tailoring Context)</label>
            <textarea
              value={coverJd}
              onChange={(e) => setCoverJd(e.target.value)}
              rows={4}
              className="input text-xs leading-relaxed"
              placeholder="Paste specific JD requirements to match technical buzzwords..."
            />
          </div>

          <button
            type="submit"
            disabled={coverLoading}
            className="btn btn-primary w-full !h-11 text-xs font-bold shadow-lg shadow-indigo-500/25"
          >
            {coverLoading ? (
              <span className="inline-flex items-center gap-2">
                <span className="spinner" /> Drafting Tailored Letter...
              </span>
            ) : (
              <span className="inline-flex items-center gap-2">
                <Wand2 size={15} /> Generate Tailored Cover Letter
              </span>
            )}
          </button>
        </form>
      </div>

      {/* Right Output Letter */}
      <div className="lg:col-span-7 space-y-4">
        {coverResult ? (
          <div className="card p-6 space-y-4 modal-in bg-[var(--surface)] border-[var(--border)] shadow-xl">
            {/* Header with copy / download */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
              <div>
                <h4 className="font-bold text-sm text-white">{coverResult.subjectLine}</h4>
                <p className="caption text-xs text-[var(--text-3)] mt-0.5">
                  {coverResult.wordCount} words · Tone: {coverResult.toneUsed}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyToClipboard(coverResult.coverLetter, "Cover letter")}
                  className="btn btn-ghost btn-sm text-xs gap-1.5"
                  title="Copy to clipboard"
                >
                  <Copy size={13} /> Copy
                </button>
                <button
                  type="button"
                  onClick={() => downloadTextFile(coverResult.coverLetter, `CoverLetter-${coverCompany || "Application"}.txt`)}
                  className="btn btn-sm btn-ghost border border-[var(--border)] text-xs gap-1.5"
                  title="Download text file"
                >
                  <Download size={13} /> Download
                </button>
              </div>
            </div>

            {/* Letter Body Preview */}
            <div className="p-5 rounded-2xl bg-black/40 border border-white/5 font-serif text-sm leading-relaxed whitespace-pre-line text-zinc-200 selection:bg-indigo-500/30">
              {coverResult.coverLetter}
            </div>
          </div>
        ) : (
          <div className="card p-12 text-center text-[var(--text-3)] space-y-3 border-dashed">
            <div className="h-12 w-12 rounded-2xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center mx-auto">
              <FileText size={24} />
            </div>
            <h3 className="font-bold text-sm text-white">No Cover Letter Generated Yet</h3>
            <p className="caption max-w-sm mx-auto text-xs text-[var(--text-2)]">
              Specify the target company and position on the left to synthesize an authentic, non-generic pitch letter.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
