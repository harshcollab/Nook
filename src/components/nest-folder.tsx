import { ChevronLeft, ChevronRight } from "lucide-react";

export type FolderItem = {
  key: string;
  title: string;
  hint: string;
  image?: string;
};

export function NestTrail({
  crumbs,
}: {
  crumbs: Array<{ label: string; onClick?: () => void }>;
}) {
  return (
    <nav aria-label="Catalog path" className="flex flex-wrap items-center gap-1 text-sm">
      {crumbs.map((c, i) => {
        const last = i === crumbs.length - 1;
        return (
          <span key={`${c.label}-${i}`} className="flex items-center gap-1">
            {i > 0 ? <span className="text-subtle">/</span> : null}
            {c.onClick && !last ? (
              <button type="button" onClick={c.onClick} className="text-muted hover:text-ink">
                {c.label}
              </button>
            ) : (
              <span className={last ? "font-medium text-ink" : "text-muted"}>{c.label}</span>
            )}
          </span>
        );
      })}
    </nav>
  );
}

export function NestBack({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex h-10 items-center gap-1 text-sm text-muted hover:text-ink">
      <ChevronLeft className="size-4" />
      {label}
    </button>
  );
}

export function NestFolders({ items, onPick }: { items: FolderItem[]; onPick: (key: string) => void }) {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {items.map((item) => (
        <li key={item.key}>
          <button
            type="button"
            data-folder={item.key}
            onClick={() => onPick(item.key)}
            className="flex w-full items-center gap-3 rounded-2xl bg-surface p-4 text-left shadow-[var(--shadow-card)] transition-transform duration-150 hover:-translate-y-0.5"
          >
            {item.image ? (
              <img src={item.image} alt="" className="size-16 shrink-0 rounded-xl object-cover" />
            ) : (
              <span className="grid size-16 shrink-0 place-items-center rounded-xl bg-paper font-display text-xl text-muted">
                {item.title.slice(0, 1)}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block font-display text-xl font-semibold leading-tight">{item.title}</span>
              <span className="mt-1 block text-sm text-muted">{item.hint}</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-subtle" />
          </button>
        </li>
      ))}
    </ul>
  );
}
