import { useState } from "react";
import { Sparkles, FileText, HelpCircle, Wand2 } from "lucide-react";
import Header from "../components/Header";
import ResumeMatcherTab from "../components/ai/ResumeMatcherTab";
import CoverLetterTab from "../components/ai/CoverLetterTab";
import InterviewPrepTab from "../components/ai/InterviewPrepTab";
import SmartParserTab from "../components/ai/SmartParserTab";

const TABS = [
  { id: "resume", label: "Resume Check", icon: Sparkles, desc: "Compare against job post" },
  { id: "cover", label: "Cover Letter", icon: FileText, desc: "Draft a tailored letter" },
  { id: "interview", label: "Interview Prep", icon: HelpCircle, desc: "Practice questions" },
  { id: "parser", label: "Job Parser", icon: Wand2, desc: "Extract job details" },
];

export default function AiSuite() {
  const [activeTab, setActiveTab] = useState("resume");

  return (
    <>
      <Header
        title="AI Tools"
        subtitle="Check resume keywords, draft cover letters, and prepare for interviews"
      />

      <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1600px] w-full mx-auto">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 p-1.5 rounded-xl bg-[var(--sidebar)] border border-[var(--border)]">
          {TABS.map(({ id, label, icon: Icon, desc }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex items-center gap-2.5 p-3 rounded-lg text-left transition-all ${
                  isActive
                    ? "bg-[var(--surface-3)] text-white shadow-sm border border-emerald-500/35"
                    : "text-[var(--text-2)] hover:text-[var(--hover-text)] hover:bg-[var(--hover-bg)]"
                }`}
              >
                <div 
                  className={`p-2 rounded-lg shrink-0 ${
                    isActive ? "bg-emerald-400 text-[#0b0d12]" : "bg-[var(--active-bg)] text-[var(--text-3)]"
                  }`}
                >
                  <Icon size={16} />
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-[13px] truncate leading-tight">{label}</div>
                  <div className="text-[11px] text-[var(--text-3)] truncate hidden sm:block mt-0.5">
                    {desc}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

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
