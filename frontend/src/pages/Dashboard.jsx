import { useEffect, useState, useCallback } from "react";
import toast from "react-hot-toast";
import { Search, ChevronLeft, ChevronRight } from "lucide-react";
import Header from "../components/Header";
import StatsSection from "../components/StatsSection";
import JobSection from "../components/JobSection";
import FilterTabs from "../components/FilterTabs";
import AddJobModal from "../components/AddJobForm";
import { fetchJobs, fetchStats, createJob, updateJob, updateJobStatus, deleteJob, exportCsv } from "../api/jobs";
import { useDebounce } from "../hooks/useDebounce";
import { useReminders } from "../context/useReminders";

const Dashboard = () => {
  const { refreshReminders } = useReminders();
  const [openModal, setOpenModal] = useState(false);
  const [editingJob, setEditingJob] = useState(null);

  const [jobs, setJobs] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 400);
  const [activeStatus, setActiveStatus] = useState(null);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Fetch jobs from backend API based on active search, status filter, and page
  const loadJobs = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, size: 20, sort: "createdAt,desc" };
      if (debouncedSearch) params.search = debouncedSearch;
      if (activeStatus) params.status = activeStatus;

      const data = await fetchJobs(params);
      setJobs(data.content);
      setTotalPages(data.totalPages);
    } catch {
      toast.error("Could not load applications");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, activeStatus, page]);

  // Load summary metrics for stats cards
  const loadStats = useCallback(async () => {
    try {
      const data = await fetchStats();
      setStats(data);
    } catch {
      // non-critical, fail silently
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("gmail") === "connected") {
      toast.success("Gmail connected! Scan your inbox to auto-update applications.", { duration: 5000 });
      window.history.replaceState({}, "", window.location.pathname);
    } else if (params.get("gmail") === "failed") {
      toast.error("Could not connect Gmail. Please check server configuration.");
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  useEffect(() => {
    setPage(0);
  }, [debouncedSearch, activeStatus]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const handleSave = async (payload, existingId) => {
    if (existingId) {
      await updateJob(existingId, payload);
    } else {
      await createJob(payload);
    }
    loadJobs();
    loadStats();
    refreshReminders();
  };

  const handleStatusChange = async (id, newStatus) => {
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, status: newStatus } : j)));
    try {
      await updateJobStatus(id, newStatus);
      toast.success(`Moved to ${newStatus.toLowerCase()}`);
      loadStats();
      refreshReminders();
    } catch {
      toast.error("Could not update status");
      loadJobs();
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this application? This cannot be undone.")) return;
    try {
      await deleteJob(id);
      toast.success("Application removed");
      loadJobs();
      loadStats();
      refreshReminders();
    } catch {
      toast.error("Could not delete application");
    }
  };

  const handleEdit = (job) => {
    setEditingJob(job);
    setOpenModal(true);
  };

  const handleExport = async () => {
    try {
      const blob = await exportCsv();
      const url = window.URL.createObjectURL(new Blob([blob]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `applications-${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success("CSV exported successfully");
    } catch {
      toast.error("Could not export CSV");
    }
  };

  const breakdown = stats?.statusBreakdown || stats?.byStatus || {};
  const totalCount = Object.values(breakdown).reduce((sum, n) => sum + (Number(n) || 0), 0);
  const counts = {
    ...breakdown,
    total: totalCount || (stats?.totalApplied ?? stats?.totalApplications ?? 0),
  };

  return (
    <>
      <Header
        onAddClick={() => {
          setEditingJob(null);
          setOpenModal(true);
        }}
        search={search}
        onSearchChange={setSearch}
        onExport={handleExport}
        title="Applications"
        subtitle="Your saved and active job applications"
        onSyncSuccess={() => {
          loadJobs();
          loadStats();
        }}
      />

      <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1600px] w-full mx-auto">
        {/* KPI Metric Overview */}
        <section aria-label="Key Performance Indicators" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatsSection
            Nocard={stats?.totalApplied ?? stats?.totalApplications ?? 0}
            interview={stats?.interview ?? counts.INTERVIEW ?? 0}
            Offer={stats?.offer ?? counts.OFFER ?? 0}
            successRate={stats?.successRate ?? 0}
            loading={loading && !stats}
          />
        </section>

        {/* Applications Directory & Pipeline List */}
        <section className="card overflow-hidden border-[var(--border)] shadow-xl" aria-label="Job Applications List">
          {/* Card Filter Bar Header */}
          <div className="p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)]">
            {/* Search Input */}
            <label className="search w-full md:max-w-xs">
              <Search size={15} aria-hidden="true" className="text-[var(--text-3)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search company or role…"
                aria-label="Search applications"
                className="text-xs"
              />
            </label>

            <FilterTabs 
              counts={counts} 
              activeStatus={activeStatus} 
              onSelect={setActiveStatus} 
            />
          </div>

          {/* Table / Mobile Cards */}
          <JobSection
            jobs={jobs}
            loading={loading}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onStatusChange={handleStatusChange}
            onAdd={() => {
              setEditingJob(null);
              setOpenModal(true);
            }}
          />

          {/* Pagination Controller */}
          {totalPages > 1 && (
            <nav 
              className="flex items-center justify-between gap-3 px-5 py-3.5 border-t border-[var(--border)] bg-[var(--sidebar)]"
              aria-label="Application List Pagination"
            >
              <span className="caption text-xs font-medium text-[var(--text-2)]">
                Showing Page <span className="text-white font-bold">{page + 1}</span> of <span className="text-white font-bold">{totalPages}</span>
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="btn btn-sm btn-ghost gap-1"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  <ChevronLeft size={14} /> Previous
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-ghost gap-1"
                  disabled={page >= totalPages - 1}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next <ChevronRight size={14} />
                </button>
              </div>
            </nav>
          )}
        </section>
      </main>

      {/* Edit / Add Job Modal */}
      {openModal && (
        <AddJobModal
          job={editingJob}
          onClose={() => {
            setOpenModal(false);
            setEditingJob(null);
          }}
          onSave={handleSave}
        />
      )}
    </>
  );
};

export default Dashboard;
