import usePersistentState from "../../utils/usePersistentState";
import { useState } from "react";
import toast from "react-hot-toast";
import { Sparkles, FileText, CheckCircle2, AlertTriangle, Copy, ArrowRight } from "lucide-react";
import { matchResume } from "../../api/ai";
import { copyToClipboard, notifyAiSource } from "../../utils/aiHelpers";

export default function ResumeMatcherTab() {
  const [resumeText, setResumeText] = usePersistentState("resume", "");
  const [jobDescription, setJobDescription] = usePersistentState("resumeJd", "");
  const [matchLoading, setMatchLoading] = useState(false);
  const [matchResult, setMatchResult] = useState(null);

  const handleMatchResume = async (e) => {
    e.preventDefault();
    if (!resumeText.trim() || !jobDescription.trim()) {
      return toast.error("Please provide both resume and job description");
    }
    setMatchLoading(true);
    try {
      const res = await matchResume({ resumeText, jobDescription });
      setMatchResult(res);
      notifyAiSource(res, "Resume match analysis complete!");
    } catch {
      toast.error("Resume match analysis failed");
    } finally {
      setMatchLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Input Forms */}
      <div className="lg:col-span-5 space-y-4">
        <div className="card p-5 space-y-4 bg-[var(--surface)] border-[var(--border)] shadow-xl">
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="label text-xs font-bold flex items-center gap-1.5 text-indigo-300">
                <Sparkles size={14} className="text-indigo-400" /> Target Job Description
              </label>
              <span className="caption text-[11px] text-[var(--text-3)]">Paste requirements</span>
            </div>
            <textarea
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              rows={6}
              placeholder="Paste the full job description or key requirements here..."
              className="input font-mono text-xs leading-relaxed"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="label text-xs font-bold flex items-center gap-1.5 text-emerald-300">
                <FileText size={14} className="text-emerald-400" /> Your Resume Content
              </label>
              <span className="caption text-[11px] text-[var(--text-3)]">Markdown or plain text</span>
            </div>
            <textarea
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              rows={8}
              placeholder="Paste your resume skills, experience, and project bullets here..."
              className="input font-mono text-xs leading-relaxed"
            />
          </div>

          <button
            onClick={handleMatchResume}
            disabled={matchLoading}
            className="btn btn-primary w-full !h-11 text-xs font-bold shadow-lg shadow-indigo-500/25"
          >
            {matchLoading ? (
              <span className="inline-flex items-center gap-2">
                <span className="spinner" /> Analyzing ATS Compatibility...
              </span>
            ) : (
              <span className="inline-flex items-center gap-2">
                <Sparkles size={15} /> Run AI Resume Match Analysis
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Right Results Panel */}
      <div className="lg:col-span-7 space-y-4">
        {matchResult ? (
          <div className="card p-6 space-y-5 modal-in bg-[var(--surface)] border-[var(--border)] shadow-xl">
            {/* Score Banner */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-gradient-to-r from-indigo-950/50 via-purple-950/30 to-black/50 border border-indigo-500/30">
              <div>
                <p className="caption uppercase tracking-wider text-[11px] text-indigo-400 font-bold">
                  Overall ATS Match Rating
                </p>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-4xl font-black text-white">
                    {matchResult.matchScore}%
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                    Grade: {matchResult.matchGrade}
                  </span>
                </div>
                <p className="caption text-xs mt-1.5 text-zinc-300 leading-relaxed max-w-md">
                  {matchResult.summary}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-black/40 border border-white/5 sm:text-right shrink-0">
                <span className="caption text-[11px] block text-[var(--text-3)] font-semibold">
                  ATS Parse Score
                </span>
                <span className="text-2xl font-black text-amber-400">
                  {matchResult.atsScore} <span className="text-xs text-[var(--text-3)] font-medium">/ 100</span>
                </span>
              </div>
            </div>

            {/* Matched Keywords */}
            <div>
              <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                <CheckCircle2 size={14} /> Matched Skills & Keywords ({matchResult.matchedKeywords?.length || 0})
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {matchResult.matchedKeywords?.map((kw, i) => (
                  <span key={i} className="px-2.5 py-1 rounded-lg text-xs font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
                    ✓ {kw}
                  </span>
                ))}
              </div>
            </div>

            {/* Missing Keywords */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                  <AlertTriangle size={14} /> Missing High-Priority Keywords ({matchResult.missingKeywords?.length || 0})
                </h4>
                <span className="caption text-[10px] text-[var(--text-3)]">Click skill to copy</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {matchResult.missingKeywords?.map((kw, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => copyToClipboard(kw, kw)}
                    title="Click to copy to clipboard"
                    className="px-2.5 py-1 rounded-lg text-xs font-medium bg-amber-500/10 text-amber-300 border border-amber-500/25 hover:bg-amber-500/20 transition-colors cursor-pointer"
                  >
                    + {kw}
                  </button>
                ))}
              </div>
            </div>

            {/* Improvement Recommendations */}
            {matchResult.improvementRecommendations?.length > 0 && (
              <div className="pt-3 border-t border-[var(--border)]">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-2">
                  Targeted Resume Recommendations
                </h4>
                <ul className="space-y-2 text-xs text-[var(--text-2)] pl-4 list-disc leading-relaxed">
                  {matchResult.improvementRecommendations.map((rec, i) => (
                    <li key={i}>{rec}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <div className="card p-12 text-center text-[var(--text-3)] space-y-3 border-dashed">
            <div className="h-12 w-12 rounded-2xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center mx-auto">
              <Sparkles size={24} />
            </div>
            <h3 className="font-bold text-sm text-white">No Analysis Executed Yet</h3>
            <p className="caption max-w-sm mx-auto text-xs text-[var(--text-2)]">
              Paste your target job posting and current resume text on the left, then click analyze to generate ATS scores and missing skills.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
