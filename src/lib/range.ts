export type DateRange = { from: string; to: string };

export function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function shiftIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function monthStartIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}-01`;
}

export function dayOf(iso: string): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

export function inIsoRange(iso: string, from?: string, to?: string): boolean {
  if (!from && !to) return true;
  const day = dayOf(iso);
  if (!day) return true;
  if (from && day < from) return false;
  if (to && day > to) return false;
  return true;
}

export const RANGE_PRESETS = [
  { id: "today", label: "Today", from: () => todayIso(), to: () => todayIso() },
  { id: "7d", label: "7 days", from: () => shiftIso(-6), to: () => todayIso() },
  { id: "30d", label: "30 days", from: () => shiftIso(-29), to: () => todayIso() },
  { id: "month", label: "This month", from: () => monthStartIso(), to: () => todayIso() },
  { id: "all", label: "All time", from: () => "", to: () => "" },
] as const;
