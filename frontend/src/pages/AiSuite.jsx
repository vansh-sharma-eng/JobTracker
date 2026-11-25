import { useState } from "react";
import { Sparkles, FileText, HelpCircle, Wand2 } from "lucide-react";
import Header from "../components/Header";
import ResumeMatcherTab from "../components/ai/ResumeMatcherTab";
import CoverLetterTab from "../components/ai/CoverLetterTab";
import InterviewPrepTab from "../components/ai/InterviewPrepTab";
import SmartParserTab from "../components/ai/SmartParserTab";

const TABS = [
  { id: "resume", label: "Resume ATS Match", icon: Sparkles, desc: "Keyword gap & scoring" },
  { id: "cover", label: "Cover Letter Generator", icon: FileText, desc: "Personalized pitch" },
  { id: "interview", label: "Interview Prep & Q&A", icon: HelpCircle, desc: "STAR model answers" },
  { id: "parser", label: "1-Click Job Parser", icon: Wand2, desc: "Extract posting details" },
];

export default function AiSuite() {
  const [activeTab, setActiveTab] = useState("resume");

  return (
    <>
      <Header
        title="AI Career Copilot"
        subtitle="Intelligent ATS analysis, personalized cover letters, and interview simulations"
      />

      <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1600px] w-full mx-auto">
        {/* Sub-navigation Segmented Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 p-1.5 rounded-2xl bg-[#0c121b] border border-[var(--border)]">
          {TABS.map(({ id, label, icon: Icon, desc }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex items-center gap-2.5 p-3 rounded-xl text-left transition-all ${
                  isActive
                    ? "bg-[var(--surface-3)] text-white shadow-md border border-[#6366f1]/40"
                    : "text-[var(--text-2)] hover:text-white hover:bg-white/[0.02]"
                }`}
              >
                <div 
                  className={`p-2 rounded-lg shrink-0 ${
                    isActive ? "bg-[#6366f1] text-white shadow-sm" : "bg-white/[0.04] text-[var(--text-3)]"
                  }`}
                >
                  <Icon size={16} />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-xs truncate leading-tight">{label}</div>
                  <div className="caption text-[10px] text-[var(--text-3)] truncate hidden sm:block mt-0.5">
                    {desc}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Dynamic Tab Views */}
        <div className="modal-in">
          {activeTab === "resume" && <ResumeMatcherTab />}
          {activeTab === "cover" && <CoverLetterTab />}
          {activeTab === "interview" && <InterviewPrepTab />}
          {activeTab === "parser" && <SmartParserTab />}
        </div>
      </main>
    </>
  );
}
