import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Trash2, Plus, Check, Tag as TagIcon, Sparkles } from "lucide-react";
import Header from "../components/Header";
import { fetchTags, createTag, updateTag, deleteTag } from "../api/tags";

const PALETTE = ["#8763ff", "#60a5fa", "#34d399", "#fbbf24", "#f87171", "#f472b6", "#a3a3a3"];

export default function Tags() {
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [color, setColor] = useState(PALETTE[0]);

  const load = useCallback(async () => {
    try {
      setTags(await fetchTags());
    } catch {
      toast.error("Could not load tags");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      await createTag(name.trim(), color);
      setName("");
      toast.success("Tag created successfully");
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not create tag");
    }
  };

  const handleColor = async (tag, newColor) => {
    try {
      await updateTag(tag.id, { name: tag.name, color: newColor });
      setTags((prev) => prev.map((t) => (t.id === tag.id ? { ...t, color: newColor } : t)));
      toast.success("Color updated");
    } catch {
      toast.error("Could not update tag");
    }
  };

  const handleDelete = async (tag) => {
    if (!window.confirm(`Delete tag "${tag.name}"? It will be removed from all applications.`)) return;
    try {
      await deleteTag(tag.id);
      setTags((prev) => prev.filter((t) => t.id !== tag.id));
      toast.success("Tag removed");
    } catch {
      toast.error("Could not delete tag");
    }
  };

  return (
    <>
      <Header
        title="Tag & Label Taxonomy"
        subtitle="Organize applications with custom colored markers, tiers, and referral tags"
      />

      <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-4xl mx-auto w-full">
        {/* Create Tag Card */}
        <section className="card p-5 sm:p-6 bg-[var(--surface)] border-[var(--border)] shadow-xl">
          <div className="flex items-center gap-2 pb-3 mb-4 border-b border-[var(--border)]">
            <TagIcon size={18} className="text-indigo-400" />
            <h2 className="card-title text-base">Create New Label</h2>
          </div>

          <form onSubmit={handleCreate} className="space-y-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Dream Company, High Salary, Referral..."
                  aria-label="New tag name"
                  className="input font-medium text-xs sm:text-sm pl-9"
                  maxLength={40}
                  required
                />
                <TagIcon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-3)]" />
              </div>

              <button 
                type="submit" 
                className="btn btn-primary sm:w-auto h-10 px-5 text-xs font-bold shadow-md shadow-indigo-500/25 shrink-0"
              >
                <Plus size={15} /> Add Label
              </button>
            </div>

            {/* Color Palette Selector */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="caption text-xs font-semibold text-[var(--text-2)] mr-1">
                Badge Accent:
              </span>
              <div className="flex items-center gap-2" role="radiogroup" aria-label="Tag colour">
                {PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={color === c}
                    aria-label={`Select color ${c}`}
                    onClick={() => setColor(c)}
                    className="h-7 w-7 rounded-full flex items-center justify-center transition-transform hover:scale-110 cursor-pointer shadow-sm"
                    style={{
                      background: c,
                      outline: color === c ? "2px solid #ffffff" : "none",
                      outlineOffset: "2px"
                    }}
                  >
                    {color === c && <Check size={13} color="#000" strokeWidth={3} />}
                  </button>
                ))}
              </div>
            </div>
          </form>
        </section>

        {/* Existing Tags Directory */}
        <section className="card overflow-hidden bg-[var(--surface)] border-[var(--border)] shadow-xl" aria-label="Current tags">
          <div className="p-4 sm:p-5 border-b border-[var(--border)] bg-[#10121b] flex items-center justify-between">
            <h3 className="font-bold text-xs uppercase tracking-wider text-white">
              Active Taxonomy Labels ({tags.length})
            </h3>
            <span className="caption text-[11px] text-[var(--text-3)]">Click dot to adjust color</span>
          </div>

          <div className="divide-y divide-[var(--border)]">
            {loading ? (
              <div className="p-6 space-y-3">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="skeleton h-10 w-full rounded-lg" />
                ))}
              </div>
            ) : tags.length === 0 ? (
              <div className="p-12 text-center text-[var(--text-3)] space-y-2">
                <TagIcon size={24} className="mx-auto text-[var(--text-3)] opacity-40" />
                <p className="font-medium text-xs text-[var(--text-2)]">No custom tags created yet</p>
                <p className="caption text-[11px]">
                  Tags are also created automatically when you type comma-separated values in an application.
                </p>
              </div>
            ) : (
              tags.map((t) => (
                <div 
                  key={t.id} 
                  className="flex items-center justify-between gap-3 p-4 hover:bg-white/[0.02] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span 
                      className="h-3 w-3 rounded-full shrink-0 shadow-sm" 
                      style={{ background: t.color, boxShadow: `0 0 10px ${t.color}60` }} 
                    />
                    <span 
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border"
                      style={{ 
                        borderColor: `${t.color}40`, 
                        color: t.color, 
                        background: `${t.color}15` 
                      }}
                    >
                      <TagIcon size={11} /> {t.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    {/* Inline color picker palette */}
                    <div className="hidden sm:flex items-center gap-1.5">
                      {PALETTE.map((c) => (
                        <button
                          key={c}
                          type="button"
                          aria-label={`Set ${t.name} to ${c}`}
                          onClick={() => handleColor(t, c)}
                          className="h-4 w-4 rounded-full transition-transform hover:scale-125 cursor-pointer"
                          style={{
                            background: c,
                            outline: t.color === c ? "2px solid #ffffff" : "none",
                            outlineOffset: "1px"
                          }}
                        />
                      ))}
                    </div>

                    <button
                      type="button"
                      className="btn btn-ghost btn-icon btn-sm hover:!text-red-400 hover:!bg-red-500/10"
                      aria-label={`Delete ${t.name}`}
                      title="Remove tag"
                      onClick={() => handleDelete(t)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </main>
    </>
  );
}
