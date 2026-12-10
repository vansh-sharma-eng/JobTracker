import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import BrandLogo from "../components/BrandLogo";

export default function Terms() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col">
      <header className="w-full max-w-3xl mx-auto px-5 sm:px-8 h-20 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5">
          <BrandLogo size={28} />
          <span className="text-[17px] font-semibold tracking-tight text-[var(--text)]">
            JobTracker
          </span>
        </Link>
        <Link
          to="/register"
          className="text-xs font-medium text-[var(--text-2)] hover:text-[var(--text)] inline-flex items-center gap-1.5"
        >
          <ArrowLeft size={14} /> Back
        </Link>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-5 sm:px-8 pb-16">
        <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border-strong)] p-6 sm:p-8 space-y-6">
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-300">
            Template notice: These Terms of Service are a starter template and should be reviewed by the site owner before public launch.
          </div>

          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text)]">Terms of Service</h1>
            <p className="text-xs text-[var(--text-3)] mt-1">Last updated: December 2026</p>
          </div>

          <section className="space-y-2 text-sm text-[var(--text-2)] leading-relaxed">
            <h2 className="text-base font-semibold text-[var(--text)]">1. Account, Password &amp; Google Sign-In</h2>
            <p>
              JobTracker is a personal tool to organize your job applications, notes, and reminders. When you create an account with a password, it is hashed with BCrypt solely for authentication. When you use Google Sign-In, we only verify your Google identity (name and email) — and if you later connect Gmail, access is strictly read-only to scan job-related replies.
            </p>
          </section>

          <section className="space-y-2 text-sm text-[var(--text-2)] leading-relaxed">
            <h2 className="text-base font-semibold text-[var(--text)]">2. Your Data &amp; Availability</h2>
            <p>
              You retain ownership of all job data and files you store in JobTracker. We provide the service on an &ldquo;as is&rdquo; basis and recommend exporting your data regularly via Settings.
            </p>
          </section>

          <section className="space-y-2 text-sm text-[var(--text-2)] leading-relaxed">
            <h2 className="text-base font-semibold text-[var(--text)]">3. Account Termination</h2>
            <p>
              You may delete your account at any time in Settings, which removes your stored data and uploaded files.
            </p>
          </section>

          <section className="space-y-2 text-sm text-[var(--text-2)] leading-relaxed">
            <h2 className="text-base font-semibold text-[var(--text)]">4. Contact</h2>
            <p>
              Questions about these terms can be sent to:{" "}
              <span className="font-mono text-xs text-[var(--text)]">vanshsharmas92005@gmail.com</span>
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
