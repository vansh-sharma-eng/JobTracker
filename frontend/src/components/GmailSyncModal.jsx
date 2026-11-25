import { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { X, Mail, CheckCircle2, AlertCircle, Send, RefreshCw, Sparkles, Inbox, ShieldCheck } from "lucide-react";
import {
  getGmailStatus,
  scanGmailInbox,
  simulateGmailEmail,
  getGmailAuthUrl,
  disconnectGmail
} from "../api/integrations";

const PRESETS = [
  {
    name: "Google Interview Invite",
    fromEmail: "recruiting@google.com",
    subject: "Interview Invitation: Senior Software Engineer at Google",
    body: "Hi Candidate,\n\nWe were impressed by your background and would like to invite you for a 45-minute technical screen next week. Please let us know your availability!\n\nBest,\nGoogle Recruiting Team"
  },
  {
    name: "Amazon Rejection Letter",
    fromEmail: "no-reply@amazon.jobs",
    subject: "Update on your Amazon Application - Software Development Engineer",
    body: "Thank you for taking the time to speak with our team. Unfortunately, at this time we have decided to pursue other candidates whose qualifications more closely align with our current needs.\n\nWe wish you the best in your job search."
  },
  {
    name: "Stripe Offer Letter",
    fromEmail: "talent@stripe.com",
    subject: "Offer of Employment: Full Stack Engineer at Stripe",
    body: "Congratulations! We are pleased to extend an official offer of employment for the Full Stack Engineer role at Stripe. Please find attached the offer letter details."
  }
];

export default function GmailSyncModal({ onClose, onSyncSuccess }) {
  const [status, setStatus] = useState(null);
  const [simulating, setSimulating] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [activeTab, setActiveTab] = useState("scan");
  const [syncResults, setSyncResults] = useState(null);

  // Simulation form
  const [fromEmail, setFromEmail] = useState(PRESETS[0].fromEmail);
  const [subject, setSubject] = useState(PRESETS[0].subject);
  const [body, setBody] = useState(PRESETS[0].body);

  const loadStatus = async () => {
    try {
      const res = await getGmailStatus();
      setStatus(res);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const handleConnect = async () => {
    setBusy(true);
    try {
      const { url } = await getGmailAuthUrl();
      window.location.href = url;
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not start Gmail connection");
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    if (!window.confirm("Disconnect Gmail? The stored access token will be removed.")) return;
    setBusy(true);
    try {
      setStatus(await disconnectGmail());
      setSyncResults(null);
      toast.success("Gmail disconnected");
    } catch {
      toast.error("Could not disconnect");
    } finally {
      setBusy(false);
    }
  };

  const handleScan = async () => {
    setScanning(true);
    setSyncResults(null);
    try {
      const res = await scanGmailInbox();
      setSyncResults(res);
      if (res.statusUpdatesApplied > 0) {
        toast.success(`Updated ${res.statusUpdatesApplied} application(s) from your inbox`);
        if (onSyncSuccess) onSyncSuccess();
      }
      loadStatus();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Inbox scan failed");
      loadStatus();
    } finally {
      setScanning(false);
    }
  };

  const handleSimulate = async (e) => {
    e.preventDefault();
    setSimulating(true);
    setSyncResults(null);
    try {
      const res = await simulateGmailEmail({ fromEmail, subject, body });
      setSyncResults(res);
      if (res.statusUpdatesApplied > 0) {
        toast.success(`Auto-updated to ${res.updates[0].newStatus}!`);
        if (onSyncSuccess) onSyncSuccess();
      } else {
        toast(res.message, { icon: "ℹ️" });
      }
      loadStatus();
    } catch {
      toast.error("Email simulation failed");
    } finally {
      setSimulating(false);
    }
  };

  const applyPreset = (preset) => {
    setFromEmail(preset.fromEmail);
    setSubject(preset.subject);
    setBody(preset.body);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="card modal-in flex flex-col w-full max-w-lg max-h-[calc(100dvh-2rem)] overflow-hidden bg-[#10121b] border-[var(--border-strong)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4.5 border-b border-[var(--border)] bg-[#131622]">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl flex items-center justify-center bg-red-500/15 border border-red-500/30 text-red-400">
              <Mail size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-white leading-tight">
                Gmail Auto-Status Synchronization
              </h2>
              <p className="caption text-[11px] text-[var(--text-3)]">
                Detect interview invites, offers, and rejections automatically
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

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4.5">
          {/* Connection Status Banner */}
          <div className="rounded-xl p-3.5 flex items-center justify-between gap-3 bg-[var(--surface-2)] border border-[var(--border)]">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={`h-2.5 w-2.5 rounded-full shrink-0 ${status?.connected ? "bg-emerald-400 shadow-[0_0_8px_#34d399]" : "bg-amber-400"
                  }`}
              />
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">
                  {status?.connected ? `Connected: ${status.email}` : "Gmail Connection Inactive"}
                </p>
                <p className="caption text-[11px] text-[var(--text-3)] truncate">
                  {status?.message || "Connect your account to enable background inbox sync."}
                </p>
              </div>
            </div>

            {status?.connected && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
                Active
              </span>
            )}
          </div>

          {/* Mode Switcher */}
          <div className="seg w-full p-1 bg-[#0c0d15] rounded-xl border border-[var(--border)]">
            <button
              type="button"
              className={`flex-1 !py-1.5 text-xs font-bold rounded-lg transition-all ${activeTab === "scan"
                  ? "bg-[var(--surface-3)] text-white shadow-sm border border-white/10"
                  : "text-[var(--text-2)] hover:text-white"
                }`}
              onClick={() => setActiveTab("scan")}
            >
              <Inbox size={13} className="inline mr-1.5" /> Inbox Scanner
            </button>
            <button
              type="button"
              className={`flex-1 !py-1.5 text-xs font-bold rounded-lg transition-all ${activeTab === "simulate"
                  ? "bg-[var(--surface-3)] text-white shadow-sm border border-white/10"
                  : "text-[var(--text-2)] hover:text-white"
                }`}
              onClick={() => setActiveTab("simulate")}
            >
              <Sparkles size={13} className="inline mr-1.5" /> Email Classifier Test
            </button>
          </div>

          {/* Tab 1: Live Inbox Scan */}
          {activeTab === "scan" && (
            <div className="space-y-4 pt-1">
              <p className="text-xs text-[var(--text-2)] leading-relaxed bg-[var(--surface)] p-3.5 rounded-xl border border-[var(--border)]">
                <ShieldCheck size={14} className="inline mr-1 text-emerald-400" />
                <span className="font-semibold text-white">Read-only security:</span> JobTracker only searches subject lines and sender addresses from the last 30 days for interview or rejection keywords.
              </p>

              {!status?.connected ? (
                <button
                  onClick={handleConnect}
                  disabled={busy || !status?.configured}
                  className="btn btn-primary w-full !h-11 text-xs font-bold shadow-lg shadow-red-500/20 !bg-gradient-to-r !from-red-600 !to-rose-600"
                >
                  <Mail size={16} /> {busy ? "Connecting Google Account..." : "Connect Gmail Account"}
                </button>
              ) : (
                <div className="flex gap-2.5">
                  <button
                    onClick={handleScan}
                    disabled={scanning}
                    className="btn btn-primary flex-1 !h-10 text-xs font-bold shadow-md shadow-indigo-500/25"
                  >
                    <RefreshCw size={14} className={scanning ? "animate-spin" : ""} />
                    {scanning ? "Scanning Inbox..." : "Scan Inbox Now"}
                  </button>
                  <button
                    onClick={handleDisconnect}
                    disabled={busy || scanning}
                    className="btn btn-ghost btn-sm text-xs border border-[var(--border)] text-red-400 hover:!bg-red-500/10"
                  >
                    Disconnect
                  </button>
                </div>
              )}

              {!status?.configured && (
                <p className="caption text-[11px] text-amber-400/90 text-center">
                  Notice: Ensure GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set on the backend environment.
                </p>
              )}
            </div>
          )}

          {/* Tab 2: Simulation / Classifier */}
          {activeTab === "simulate" && (
            <form onSubmit={handleSimulate} className="space-y-3.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="label text-xs !mb-0 font-bold">Quick Sample Presets:</span>
                <div className="flex gap-1.5">
                  {PRESETS.map((p, idx) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => applyPreset(p)}
                      className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[var(--surface-3)] border border-[var(--border)] hover:border-indigo-400 text-zinc-300 transition-colors"
                    >
                      {idx === 0 ? "Interview" : idx === 1 ? "Rejection" : "Offer"}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="label text-xs">Sender / From Address</label>
                <input
                  type="text"
                  value={fromEmail}
                  onChange={(e) => setFromEmail(e.target.value)}
                  className="input text-xs"
                  required
                />
              </div>

              <div>
                <label className="label text-xs">Email Subject Line</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="input text-xs"
                  required
                />
              </div>

              <div>
                <label className="label text-xs">Email Body Snippet</label>
                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  rows={4}
                  className="input text-xs leading-relaxed"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={simulating}
                className="btn btn-primary w-full !h-10 text-xs font-bold shadow-md shadow-indigo-500/25"
              >
                <Send size={14} />
                {simulating ? "Classifying Message..." : "Classify & Update Matching Application"}
              </button>
            </form>
          )}

          {/* Classification Results */}
          {syncResults && (
            <div className="rounded-xl p-4 bg-black/50 border border-[var(--border-strong)] space-y-2.5 modal-in">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                {syncResults.statusUpdatesApplied > 0 ? (
                  <CheckCircle2 size={16} className="text-emerald-400" />
                ) : (
                  <AlertCircle size={16} className="text-amber-400" />
                )}
                <span>{syncResults.message}</span>
              </div>

              {syncResults.updates?.map((u, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)]"
                >
                  <div className="min-w-0 flex-1 mr-2">
                    <span className="font-bold text-white truncate block">{u.companyName}</span>
                    <span className="caption text-[11px] text-[var(--text-3)] truncate block">{u.emailSubject}</span>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="badge badge-interview text-[10px] font-bold">
                      {u.previousStatus} → {u.newStatus}
                    </span>
                    <span className="caption block text-[10px] text-emerald-400 font-semibold mt-0.5">
                      {u.confidence} confidence
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
