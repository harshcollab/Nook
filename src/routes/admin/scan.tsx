import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { getDashboard, lookupTag } from "@/lib/server/inventory";
import { Scanner } from "@/components/scanner";
import { TagPicker } from "@/components/tag-picker";
import { KpiPill } from "@/components/kpi-pill";

export const Route = createFileRoute("/admin/scan")({ component: AdminScan });

function AdminScan() {
  const navigate = useNavigate();
  const dash = useQuery({ queryKey: ["dashboard"], queryFn: () => getDashboard() });

  async function go(tagId: string) {
    const tag = await lookupTag({ data: { id: tagId } });
    if (!tag) {
      toast.error("Unknown tag. Print it first.");
      return;
    }
    if (tag.status === "blank") {
      void navigate({ to: "/admin/assign/$tagId", params: { tagId: tag.id } });
      return;
    }
    void navigate({ to: "/p/$tagId", params: { tagId: tag.id } });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header>
        <p className="text-[0.7rem] uppercase tracking-[0.18em] text-muted">Register</p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Scan the QR</h1>
        <p className="mt-2 text-sm text-muted">A blank tag opens assign. An assigned tag shows the product.</p>
      </header>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <KpiPill
          label="Blank"
          value={dash.data?.blank_tags}
          onClick={() => void navigate({ to: "/admin/tags", search: { status: "blank" } })}
        />
        <KpiPill
          label="On floor"
          value={dash.data?.in_stock}
          onClick={() => void navigate({ to: "/admin/tags", search: { status: "assigned" } })}
        />
        <KpiPill
          label="Sold"
          value={dash.data?.sold}
          onClick={() => void navigate({ to: "/admin/tags", search: { status: "sold" } })}
        />
      </div>
      <Scanner onCode={(id) => void go(id)} hint="Scan a tag on the product" />
      <TagPicker status="blank" title="Blank tags on this device" empty="Print a batch first." onPick={(id) => void go(id)} />
      <TagPicker status="assigned" title="On the floor" empty="Nothing assigned yet." onPick={(id) => void go(id)} />
    </div>
  );
}
