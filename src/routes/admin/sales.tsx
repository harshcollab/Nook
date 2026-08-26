import { useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { cancelSale, completeSale, listSales } from "@/lib/server/inventory";
import { downloadExcel } from "@/lib/csv";
import { formatClock, formatDay, formatMoney, formatWhen } from "@/lib/format";
import { inIsoRange } from "@/lib/range";
import { useStaff } from "@/hooks/use-staff";
import type { Sale } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { KpiPill } from "@/components/kpi-pill";
import { ExcelReport } from "@/components/date-range";

type BillFocus = "all" | "open" | "completed" | "cancelled" | "past";

export const Route = createFileRoute("/admin/sales")({
  component: SalesPage,
  validateSearch: (raw: Record<string, unknown>): { focus?: BillFocus; q?: string } => ({
    ...(raw.focus === "open" ||
    raw.focus === "past" ||
    raw.focus === "completed" ||
    raw.focus === "cancelled" ||
    raw.focus === "all"
      ? { focus: raw.focus }
      : {}),
    ...(typeof raw.q === "string" ? { q: raw.q } : {}),
  }),
});

function SalesPage() {
  const qc = useQueryClient();
  const staff = useStaff();
  const navigate = useNavigate({ from: "/admin/sales" });
  const { focus = "all", q: qSearch } = Route.useSearch();
  const [openId, setOpenId] = useState<string | null>(null);
  const [q, setQ] = useState(qSearch ?? "");
  const { data, isLoading } = useQuery({
    queryKey: ["sales"],
    queryFn: () => listSales({ data: {} }),
  });

  const allBills = data ?? [];
  const needle = q.trim().toLowerCase();
  const searched = useMemo(() => {
    if (!needle) return allBills;
    return allBills.filter((s) =>
      `${s.order_id} ${s.customer_name} ${s.token_no} ${s.acted_by} ${s.items.map((i) => i.name).join(" ")}`
        .toLowerCase()
        .includes(needle),
    );
  }, [allBills, needle]);

  const shown = searched.filter((s) => {
    if (focus === "open") return s.status === "placed";
    if (focus === "completed") return s.status === "completed";
    if (focus === "cancelled") return s.status === "cancelled";
    if (focus === "past") return s.status !== "placed";
    return true;
  });

  const openCount = allBills.filter((s) => s.status === "placed").length;
  const doneCount = allBills.filter((s) => s.status === "completed").length;
  const cancelCount = allBills.filter((s) => s.status === "cancelled").length;
  const revenue = allBills.filter((s) => s.status === "completed").reduce((n, s) => n + s.total_cents, 0);

  const complete = useMutation({
    mutationFn: (id: string) => completeSale({ data: { id, actor: staff.username } }),
    onSuccess: () => {
      toast.success("Bill completed");
      void qc.invalidateQueries();
    },
    onError: (err: Error) => toast.error(err.message),
  });
  const cancel = useMutation({
    mutationFn: (id: string) => cancelSale({ data: { id, actor: staff.username } }),
    onSuccess: () => {
      toast.success("Bill cancelled · stock returned");
      void qc.invalidateQueries();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function setFocus(next: BillFocus) {
    void navigate({ search: next === "all" ? {} : { focus: next } });
  }

  function exportExcel(range: { from: string; to: string }) {
    const rows = shown.filter((s) => inIsoRange(s.created_at, range.from, range.to));
    if (!rows.length) {
      toast.error("No bills in that period");
      return;
    }
    const excel = rows.flatMap((sale) =>
      (sale.items.length ? sale.items : [{ id: "", name: "", tag_id: "", price_cents: 0 }]).map((item) => [
        sale.order_id,
        sale.token_no,
        sale.customer_name,
        sale.status,
        formatWhen(sale.created_at),
        item.name,
        item.tag_id,
        item.price_cents ? item.price_cents / 100 : "",
        sale.total_cents / 100,
        sale.acted_by,
        sale.status === "completed" ? "approved" : sale.status === "cancelled" ? "cancelled" : "",
        sale.acted_at ? formatWhen(sale.acted_at) : "",
      ]),
    );
    downloadExcel(
      "nook-bills",
      "Bills",
      ["Order ID", "Token", "Customer", "Status", "Placed", "Item", "Tag", "Item ₹", "Total ₹", "Acted by", "Action", "Acted at"],
      excel,
    );
    toast.success("Bills spreadsheet downloaded");
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[0.7rem] uppercase tracking-[0.18em] text-muted">Counter</p>
          <h1 className="mt-1 font-display text-3xl font-semibold">Bills</h1>
          <p className="mt-2 text-sm text-muted">Tap a KPI to filter. Excel asks for a period when you download.</p>
        </div>
        <ExcelReport onDownload={exportExcel} />
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <KpiPill label="All bills" value={allBills.length} active={focus === "all"} onClick={() => setFocus("all")} />
        <KpiPill label="Open" value={openCount} active={focus === "open"} onClick={() => setFocus("open")} />
        <KpiPill label="Completed" value={doneCount} active={focus === "completed" || focus === "past"} onClick={() => setFocus("completed")} />
        <KpiPill label="Cancelled" value={cancelCount} active={focus === "cancelled"} onClick={() => setFocus("cancelled")} />
        <KpiPill
          label="Revenue"
          value={formatMoney(revenue)}
          active={focus === "completed" || focus === "past"}
          onClick={() => setFocus("completed")}
        />
      </div>

      <Input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search order, token, customer or item"
        aria-label="Search bills"
        className="max-w-md"
      />

      {isLoading && <div className="peg-shimmer h-32 rounded-2xl" />}

      {shown.length === 0 && !isLoading && (
        <p className="rounded-2xl bg-paper px-4 py-6 text-sm text-muted">Nothing in this filter.</p>
      )}

      <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">
        {shown.map((sale) => (
          <li key={sale.id}>
            <BillCard
              sale={sale}
              open={openId === sale.id}
              onToggle={() => setOpenId(openId === sale.id ? null : sale.id)}
              onComplete={sale.status === "placed" ? () => complete.mutate(sale.id) : undefined}
              onCancel={sale.status === "placed" ? () => cancel.mutate(sale.id) : undefined}
              busy={complete.isPending || cancel.isPending}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function BillCard({
  sale,
  open,
  onToggle,
  onComplete,
  onCancel,
  busy,
}: {
  sale: Sale;
  open: boolean;
  onToggle: () => void;
  onComplete?: () => void;
  onCancel?: () => void;
  busy?: boolean;
}) {
  const actorLine =
    sale.status === "completed" && sale.acted_by
      ? `Approved by ${sale.acted_by}`
      : sale.status === "cancelled" && sale.acted_by
        ? `Cancelled by ${sale.acted_by}`
        : null;

  return (
    <Card className="p-0">
      <button type="button" onClick={onToggle} className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-display text-lg font-semibold tracking-wide">{sale.order_id}</p>
            <Badge tone={sale.status}>{sale.status}</Badge>
          </div>
          <p className="mt-0.5 text-sm text-ink">
            Token {sale.token_no}
            {sale.customer_name ? ` · ${sale.customer_name}` : ""}
          </p>
          <p className="text-xs text-muted">
            {formatDay(sale.created_at)} · {formatClock(sale.created_at)} · {sale.item_count} item
            {sale.item_count === 1 ? "" : "s"}
          </p>
          {actorLine ? <p className="mt-1 text-xs text-muted">{actorLine}</p> : null}
        </div>
        <p className="text-sm tabular-nums">{formatMoney(sale.total_cents)}</p>
      </button>
      {open && (
        <div className="space-y-3 border-t border-line px-4 py-3 print-receipt">
          <div className="flex items-baseline justify-between text-sm">
            <span className="tracking-wide text-muted">{sale.order_id}</span>
            <span className="text-muted">{formatWhen(sale.created_at)}</span>
          </div>
          {sale.note ? <p className="text-sm text-muted">Note: {sale.note}</p> : null}
          {actorLine ? (
            <p className="text-sm text-muted">
              {actorLine}
              {sale.acted_at ? ` · ${formatWhen(sale.acted_at)}` : ""}
            </p>
          ) : null}
          <ul className="divide-y divide-line">
            {sale.items.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-1.5 text-sm">
                <span className="min-w-0">
                  <span className="block">{item.name}</span>
                  <span className="text-xs tracking-[0.14em] text-muted">{item.tag_id}</span>
                </span>
                <span className="tabular-nums">{formatMoney(item.price_cents)}</span>
              </li>
            ))}
          </ul>
          <div className="flex items-baseline justify-between font-display text-lg">
            <span>Total</span>
            <span className="tabular-nums">{formatMoney(sale.total_cents)}</span>
          </div>
          {sale.status === "placed" && onComplete && onCancel && (
            <div className="no-print flex gap-2">
              <Button className="flex-1" onClick={onComplete} disabled={busy}>
                Approve
              </Button>
              <Button className="flex-1" variant="secondary" onClick={onCancel} disabled={busy}>
                Cancel
              </Button>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
