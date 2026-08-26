import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, ScanLine, Tags } from "lucide-react";
import { getDashboard } from "@/lib/server/inventory";
import { formatMoney, formatWhen, productTitle } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const Route = createFileRoute("/admin/")({ component: AdminHome });

function AdminHome() {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => getDashboard(),
  });
  const low = data?.low_stock.slice(0, 5) ?? [];
  const bills = data?.recent_sales.slice(0, 5) ?? [];

  return (
    <div className="space-y-6">
      <header className="peg-enter">
        <p className="text-[0.7rem] uppercase tracking-[0.18em] text-muted">Today</p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Staff desk</h1>
      </header>

      <div className="peg-enter-2 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <Stat to="/admin/sales" search={{ focus: "open" }} label="Open bills" value={data?.open_orders} loading={isLoading} />
        <Stat to="/admin/products" search={{ stock: "in" }} label="In stock" value={data?.in_stock} loading={isLoading} />
        <Stat to="/admin/tags" search={{ status: "blank" }} label="Blank tags" value={data?.blank_tags} loading={isLoading} />
        <Stat to="/admin/products" search={{ stock: "sold" }} label="Sold" value={data?.sold} loading={isLoading} />
        <Stat to="/admin/sales" search={{ focus: "completed" }} label="Completed" value={data ? formatMoney(data.revenue_cents) : undefined} loading={isLoading} money />
      </div>

      <div className="peg-enter-3 grid gap-3 sm:grid-cols-2">
        <Button asChild size="lg" className="h-16 justify-between rounded-2xl">
          <Link to="/admin/scan">
            Scan to register
            <ScanLine className="size-5" />
          </Link>
        </Button>
        <Button asChild size="lg" variant="secondary" className="h-16 justify-between rounded-2xl">
          <Link to="/admin/tags" search={{}}>
            Print tags
            <Tags className="size-5" />
          </Link>
        </Button>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">Low stock</h2>
          <Link to="/admin/products" search={{ stock: "low" }} className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
            All <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
        {isLoading && <div className="peg-shimmer h-20 rounded-2xl" />}
        {data && low.length === 0 && (
          <p className="rounded-2xl bg-paper px-4 py-3 text-sm text-muted">Every product is above its floor.</p>
        )}
        <ul className="grid gap-2">
          {low.map((p) => (
            <li key={p.id}>
              <Link to="/admin/products" search={{ q: p.name }}>
                <Card className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium">{productTitle(p)}</p>
                    <p className="text-xs text-muted">
                      {p.category_name} · {p.size_label || p.material}
                    </p>
                  </div>
                  <Badge tone="warn">{p.stock} left</Badge>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">Recent bills</h2>
          <Link to="/admin/sales" search={{}} className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
            All <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
        <ul className="grid gap-2">
          {bills.map((sale) => (
            <li key={sale.id}>
              <Link to="/admin/sales" search={{}}>
                <div className="flex items-center justify-between rounded-xl bg-paper px-4 py-3">
                  <div>
                    <p className="text-sm font-medium tracking-wide">{sale.order_id}</p>
                    <p className="text-xs text-muted">
                      Token {sale.token_no}
                      {sale.customer_name ? ` · ${sale.customer_name}` : ""} · {formatWhen(sale.created_at)}
                    </p>
                    {sale.acted_by ? (
                      <p className="text-xs text-muted">
                        {sale.status === "completed" ? "Approved" : sale.status === "cancelled" ? "Cancelled" : "Acted"} by{" "}
                        {sale.acted_by}
                      </p>
                    ) : null}
                  </div>
                  <div className="text-right">
                    <p className="text-sm tabular-nums">{formatMoney(sale.total_cents)}</p>
                    <Badge tone={sale.status}>{sale.status}</Badge>
                  </div>
                </div>
              </Link>
            </li>
          ))}
          {data && bills.length === 0 && (
            <p className="text-sm text-muted">No bills yet. Place an order from the store.</p>
          )}
        </ul>
      </section>
    </div>
  );
}

function Stat({
  label,
  value,
  loading,
  money,
  to,
  search,
}: {
  label: string;
  value?: string | number;
  loading?: boolean;
  money?: boolean;
  to: "/admin/sales" | "/admin/products" | "/admin/tags";
  search?: { q?: string; low?: boolean; stock?: "in" | "low" | "out" | "sold" } | { status?: string; q?: string } | { focus?: "open" | "past" | "completed" | "cancelled" };
}) {
  return (
    <Link to={to} search={search ?? {}} className="block">
      <div className="rounded-full bg-paper px-5 py-4 transition-transform duration-150 hover:-translate-y-0.5 hover:bg-surface">
        <p className="text-[0.65rem] uppercase tracking-[0.16em] text-muted">{label}</p>
        {loading ? (
          <div className="peg-shimmer mt-2 h-8 w-16 rounded-md" />
        ) : (
          <p className={`mt-1 font-display font-semibold tabular-nums ${money ? "text-2xl" : "text-3xl"}`}>
            {value ?? "—"}
          </p>
        )}
      </div>
    </Link>
  );
}
