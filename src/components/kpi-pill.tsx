import { cn } from "@/lib/utils";

export function KpiPill({
  label,
  value,
  active,
  onClick,
  loading,
}: {
  label: string;
  value?: string | number;
  active?: boolean;
  onClick?: () => void;
  loading?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-full px-5 py-4 text-left transition-transform duration-150 hover:-translate-y-0.5",
        active ? "bg-accent text-accent-fg" : "bg-paper text-ink hover:bg-surface",
      )}
    >
      <p className={cn("text-[0.65rem] uppercase tracking-[0.16em]", active ? "text-accent-fg/70" : "text-muted")}>
        {label}
      </p>
      {loading ? (
        <div className="peg-shimmer mt-2 h-8 w-16 rounded-md" />
      ) : (
        <p className="mt-1 font-display text-2xl font-semibold tabular-nums sm:text-3xl">{value ?? "—"}</p>
      )}
    </button>
  );
}
