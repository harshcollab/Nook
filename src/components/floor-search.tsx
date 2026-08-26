import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { searchDesk } from "@/lib/server/inventory";
import { productTitle } from "@/lib/format";
import { Input } from "@/components/ui/input";

export function FloorSearch() {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const delayed = useDebounced(q, 180);

  const results = useQuery({
    queryKey: ["desk-search", delayed],
    queryFn: () => searchDesk({ data: { q: delayed } }),
    enabled: delayed.trim().length >= 1,
  });

  const products = results.data?.products ?? [];
  const tags = results.data?.tags ?? [];
  const show = open && delayed.trim().length >= 1;

  return (
    <div className="relative min-w-0 flex-1 max-w-xl">
      <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
      <Input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 160)}
        placeholder="Product or tag number"
        aria-label="Search product or tag"
        className="h-9 pl-8 text-sm"
      />
      {show && (
        <div className="absolute top-[calc(100%+6px)] z-30 w-[min(100%,20rem)] overflow-hidden rounded-xl bg-surface shadow-[var(--shadow-float)]">
          {results.isFetching && <p className="px-3 py-2 text-xs text-muted">Searching…</p>}
          {products.length === 0 && tags.length === 0 && !results.isFetching && (
            <p className="px-3 py-2 text-xs text-muted">No match</p>
          )}
          {products.map((p) => (
            <button
              key={p.id}
              type="button"
              className="flex w-full flex-col items-start px-3 py-2 text-left text-sm hover:bg-paper"
              onMouseDown={() => {
                void navigate({ to: "/admin/products", search: { q: p.name } });
                setOpen(false);
              }}
            >
              <span className="font-medium">{productTitle(p)}</span>
              <span className="text-xs text-muted">
                {p.size_label} · catalog
              </span>
            </button>
          ))}
          {tags.map((t) => (
            <button
              key={t.id}
              type="button"
              className="flex w-full flex-col items-start px-3 py-2 text-left text-sm hover:bg-paper"
              onMouseDown={() => {
                void navigate({ to: "/p/$tagId", params: { tagId: t.id } });
                setOpen(false);
              }}
            >
              <span className="font-medium tracking-[0.12em]">{t.id}</span>
              <span className="text-xs text-muted">{t.product_name ? `${t.status} · ${t.product_name}` : t.status}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function useDebounced(value: string, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setV(value), ms);
    return () => window.clearTimeout(t);
  }, [value, ms]);
  return v;
}
