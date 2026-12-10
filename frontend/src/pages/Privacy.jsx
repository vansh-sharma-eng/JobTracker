import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import BrandLogo from "../components/BrandLogo";

export default function Privacy() {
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
            Template notice: This Privacy Policy is a starter template and should be reviewed by the site owner before public launch.
          </div>

          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text)]">Privacy Policy</h1>
            <p className="text-xs text-[var(--text-3)] mt-1">Last updated: December 2026</p>
          </div>

          <section className="space-y-2 text-sm text-[var(--text-2)] leading-relaxed">
            <h2 className="text-base font-semibold text-[var(--text)]">1. What We Collect &amp; Why</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong className="text-[var(--text)]">Name &amp; Email:</strong> Used to identify your account and keep your job applications separated from other users.
              </li>
              <li>
                <strong className="text-[var(--text)]">Password:</strong> If you register with email and password, your password is hashed with BCrypt before storage so we can verify your login. We never store plain-text passwords.
              </li>
              <li>
                <strong className="text-[var(--text)]">Google Sign-In &amp; Optional Gmail Access:</strong> When you sign in with Google, we verify your Google ID token to get your name and email without storing a Google password. If you optionally connect Gmail, we request read-only Gmail access solely to detect interview, offer, or rejection replies and update your job statuses.
              </li>
              <li>
                <strong className="text-[var(--text)]">Job Search Data:</strong> Applications, company names, roles, notes, tags, follow-up dates, and files you upload are stored only to power your workspace.
              </li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-[var(--text-2)] leading-relaxed">
            <h2 className="text-base font-semibold text-[var(--text)]">2. How We Use Your Data</h2>
            <p>
              Your data is used solely to provide your JobTracker workspace, sync follow-up reminders, and run optional AI or Gmail helpers you explicitly trigger. We do not sell your personal data.
            </p>
          </section>

          <section className="space-y-2 text-sm text-[var(--text-2)] leading-relaxed">
            <h2 className="text-base font-semibold text-[var(--text)]">3. Data Deletion</h2>
            <p>
              You can delete your account at any time from Settings. Deleting your account permanently removes your user profile, job applications, tags, attachments, tokens, and Gmail connection from our database and storage.
            </p>
          </section>

          <section className="space-y-2 text-sm text-[var(--text-2)] leading-relaxed">
            <h2 className="text-base font-semibold text-[var(--text)]">4. Contact</h2>
            <p>
              For privacy questions or data requests, contact:{" "}
              <span className="font-mono text-xs text-[var(--text)]">vanshsharmas92005@gmail.com</span>
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
