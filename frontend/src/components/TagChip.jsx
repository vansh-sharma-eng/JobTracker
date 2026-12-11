import { Tag as TagIcon } from "lucide-react";

export function TagChip({ tag, showIcon = false }) {
  const color = tag?.color || "#10b981";
  return (
    <span
      title={tag?.name}
      className="h-5 inline-flex items-center gap-1 px-2 rounded-md border text-[11px] font-medium whitespace-nowrap max-w-[110px] shrink-0"
      style={{
        color: `color-mix(in srgb, ${color} 70%, var(--text))`,
        background: `color-mix(in srgb, ${color} 12%, transparent)`,
        borderColor: `color-mix(in srgb, ${color} 35%, transparent)`,
      }}
    >
      {showIcon && <TagIcon size={10} className="shrink-0" />}
      <span className="truncate">{tag?.name}</span>
    </span>
  );
}

export function TagOverflowChip({ count, names }) {
  if (!count || count <= 0) return null;
  return (
    <span
      title={names.join(", ")}
      className="h-5 inline-flex items-center px-2 rounded-md border border-[var(--border)] bg-[var(--surface-2)] text-[11px] font-medium text-[var(--text-2)] whitespace-nowrap shrink-0"
    >
      +{count}
    </span>
  );
}

export default TagChip;
