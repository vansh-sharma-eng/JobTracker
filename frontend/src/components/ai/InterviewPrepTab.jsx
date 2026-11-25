import usePersistentState from "../../utils/usePersistentState";
import { useState } from "react";
import toast from "react-hot-toast";
import { notifyAiSource } from "../../utils/aiHelpers";
import { HelpCircle, Layers, Sparkles, MessageCircleQuestion, Lightbulb, Check } from "lucide-react";
import { generateInterviewQuestions } from "../../api/ai";

export default function InterviewPrepTab() {
  const [prepCompany, setPrepCompany] = usePersistentState("prepCompany", "");
  const [prepRole, setPrepRole] = usePersistentState("prepRole", "");
  const [prepJd, setPrepJd] = usePersistentState("prepJd", "");
  const [prepLoading, setPrepLoading] = useState(false);
  const [prepResult, setPrepResult] = useState(null);

  const handleGenerateQuestions = async (e) => {
    e.preventDefault();
    setPrepLoading(true);
    try {
      const res = await generateInterviewQuestions({
        companyName: prepCompany,
        role: prepRole,
        jobDescription: prepJd,
      });
      setPrepResult(res);
      notifyAiSource(res, "Interview questions generated!");
    } catch {
      toast.error("Question generation failed");
    } finally {
      setPrepLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Parameter Input Form */}
      <form onSubmit={handleGenerateQuestions} className="card p-5 space-y-4 bg-[var(--surface)] border-[var(--border)] shadow-xl">
        <div className="flex items-center gap-2 pb-2 border-b border-[var(--border)]">
          <HelpCircle size={16} className="text-amber-400" />
          <h3 className="font-bold text-sm text-white">Interview Simulation Parameters</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="label text-xs">Target Company <span className="text-red-400">*</span></label>
            <input
              type="text"
              value={prepCompany}
              onChange={(e) => setPrepCompany(e.target.value)}
              required
              placeholder="e.g. Uber, Stripe..."
              className="input text-xs"
            />
          </div>
          <div>
            <label className="label text-xs">Role / Seniority <span className="text-red-400">*</span></label>
            <input
              type="text"
              value={prepRole}
              onChange={(e) => setPrepRole(e.target.value)}
              required
              placeholder="e.g. Backend Engineer L4"
              className="input text-xs"
            />
          </div>
          <div>
            <label className="label text-xs">Tech Stack / JD Focus</label>
            <input
              type="text"
              value={prepJd}
              onChange={(e) => setPrepJd(e.target.value)}
              placeholder="e.g. Distributed Systems, Kafka, Go..."
              className="input text-xs"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={prepLoading}
          className="btn btn-primary w-full !h-11 text-xs font-bold shadow-lg shadow-indigo-500/25"
        >
          {prepLoading ? (
            <span className="inline-flex items-center gap-2">
              <span className="spinner" /> Generating Targeted Questions & STAR Guidelines...
            </span>
          ) : (
            <span className="inline-flex items-center gap-2">
              <Sparkles size={15} /> Generate Tailored Interview Simulation
            </span>
          )}
        </button>
      </form>

      {/* Results View */}
      {prepResult ? (
        <div className="space-y-6 modal-in">
          {/* Technical Questions */}
          <div className="card p-6 space-y-4 bg-[var(--surface)] border-[var(--border)] shadow-xl">
            <h3 className="font-bold text-sm flex items-center gap-2 text-indigo-400">
              <Layers size={18} /> Technical & Architecture Scenarios
            </h3>

            <div className="space-y-3.5">
              {prepResult.technicalQuestions?.map((q, i) => (
                <div key={i} className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] space-y-2.5">
                  <p className="font-bold text-sm text-white flex items-start gap-2">
                    <span className="text-indigo-400 shrink-0 font-mono">Q{i + 1}.</span>
                    <span>{q.question}</span>
                  </p>
                  <p className="caption text-xs italic text-[var(--text-3)] pl-6">
                    Why recruiters ask this: {q.whyAsked}
                  </p>
                  <div className="p-3 rounded-xl bg-black/40 border border-white/5 text-xs text-zinc-300 ml-6 leading-relaxed">
                    <span className="font-bold text-emerald-400 flex items-center gap-1 mb-1">
                      <Lightbulb size={13} /> Recommended Talking Points:
                    </span>
                    {q.modelAnswerKeyPoints}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Behavioral Questions */}
          <div className="card p-6 space-y-4 bg-[var(--surface)] border-[var(--border)] shadow-xl">
            <h3 className="font-bold text-sm flex items-center gap-2 text-amber-400">
              <Sparkles size={18} /> Behavioral & Culture (STAR Framework)
            </h3>

            <div className="space-y-3.5">
              {prepResult.behavioralQuestions?.map((q, i) => (
                <div key={i} className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] space-y-2.5">
                  <p className="font-bold text-sm text-white flex items-start gap-2">
                    <span className="text-amber-400 shrink-0 font-mono">Q{i + 1}.</span>
                    <span>{q.question}</span>
                  </p>
                  <p className="caption text-xs italic text-[var(--text-3)] pl-6">
                    Evaluation focus: {q.whyAsked}
                  </p>
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-200 ml-6 leading-relaxed">
                    <span className="font-bold block mb-1">STAR Method Structure (Situation, Task, Action, Result):</span>
                    {q.starMethodTip}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Questions to Ask Interviewer */}
          <div className="card p-6 space-y-3 bg-[var(--surface)] border-[var(--border)] shadow-xl">
            <h3 className="font-bold text-sm text-emerald-400 flex items-center gap-2">
              <MessageCircleQuestion size={18} /> High-Signal Reverse Questions to Ask the Interviewer
            </h3>
            <ul className="space-y-2 text-xs text-zinc-300 pl-5 list-disc leading-relaxed">
              {prepResult.questionsToAskInterviewer?.map((q, i) => (
                <li key={i}>{q}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <div className="card p-12 text-center text-[var(--text-3)] space-y-3 border-dashed">
          <div className="h-12 w-12 rounded-2xl bg-amber-500/10 text-amber-400 flex items-center justify-center mx-auto">
            <HelpCircle size={24} />
          </div>
          <h3 className="font-bold text-sm text-white">No Interview Prep Generated Yet</h3>
          <p className="caption max-w-sm mx-auto text-xs text-[var(--text-2)]">
            Enter the company and job title above to generate high-yield technical and behavioral questions tailored to the position.
          </p>
        </div>
      )}
    </div>
  );
}
