import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { listTags } from "@/lib/server/inventory";
import { Badge } from "@/components/ui/badge";

export function TagPicker({
  status,
  title,
  empty,
  onPick,
  limit = 5,
}: {
  status: "blank" | "assigned" | "sold";
  title: string;
  empty: string;
  onPick: (id: string) => void;
  limit?: number;
}) {
  const tags = useQuery({
    queryKey: ["tags", status, "picker", limit],
    queryFn: () => listTags({ data: { status, limit } }),
  });
  const shown = tags.data ?? [];

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[0.7rem] font-medium uppercase tracking-[0.16em] text-muted">{title}</h2>
        <Link
          to="/admin/tags"
          search={{ status }}
          className="text-xs text-muted hover:text-ink"
        >
          View all
        </Link>
      </div>
      {tags.isLoading && <div className="peg-shimmer h-16 rounded-xl" />}
      {tags.data && tags.data.length === 0 && <p className="text-sm text-muted">{empty}</p>}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {shown.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onPick(t.id)}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-surface px-3 text-xs font-medium tracking-[0.12em] shadow-[var(--shadow-card)]"
          >
            {t.id}
            <Badge tone={t.status}>{t.status}</Badge>
          </button>
        ))}
      </div>
    </section>
  );
}
