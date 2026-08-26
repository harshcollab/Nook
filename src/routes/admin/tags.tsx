import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  assignTag,
  createProduct,
  deleteTag,
  generateProductTags,
  generateTags,
  getDashboard,
  listCategories,
  listProducts,
  listTags,
} from "@/lib/server/inventory";
import { downloadExcel } from "@/lib/csv";
import { downloadQrPdf } from "@/lib/qr-sheet";
import { formatMoney, formatWhen, productTitle } from "@/lib/format";
import { inIsoRange } from "@/lib/range";
import type { Product, Tag, TagStatus } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { QrMark } from "@/components/qr-mark";
import { KpiPill } from "@/components/kpi-pill";
import { ExcelReport } from "@/components/date-range";

export const Route = createFileRoute("/admin/tags")({
  component: AdminTags,
  validateSearch: (raw: Record<string, unknown>): { status?: TagStatus; q?: string } => ({
    ...(raw.status === "blank" || raw.status === "assigned" || raw.status === "sold" ? { status: raw.status } : {}),
    ...(typeof raw.q === "string" ? { q: raw.q } : {}),
  }),
});

function AdminTags() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/admin/tags" });
  const [mode, setMode] = useState<"blank" | "product" | "manage">(search.status ? "manage" : "blank");
  const [count, setCount] = useState("");
  const [productCount, setProductCount] = useState("");
  const [productId, setProductId] = useState<string | null>(null);
  const [printIds, setPrintIds] = useState<string[] | null>(null);
  const [printName, setPrintName] = useState<string | null>(null);
  const [filter, setFilter] = useState<TagStatus | "all">(search.status ?? "all");
  const [q, setQ] = useState(search.q ?? "");
  const [adding, setAdding] = useState(false);
  const qc = useQueryClient();

  const dash = useQuery({ queryKey: ["dashboard"], queryFn: () => getDashboard() });
  const blank = useQuery({
    queryKey: ["tags", "blank"],
    queryFn: () => listTags({ data: { status: "blank", limit: 100 } }),
  });
  const allTags = useQuery({
    queryKey: ["tags", "manage", filter, q],
    queryFn: () =>
      listTags({
        data: {
          status: filter === "all" ? undefined : filter,
          q: q.trim() || undefined,
          limit: 2000,
        },
      }),
  });
  const products = useQuery({
    queryKey: ["products", "all"],
    queryFn: () => listProducts({ data: {} }),
  });
  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: () => listCategories(),
  });

  async function afterGenerate(ids: string[], heading: string, made: number) {
    setPrintIds(ids);
    if (made > 40) {
      try {
        await downloadQrPdf(ids, heading);
        toast.success(`${made} unique tags · PDF downloaded`);
      } catch {
        toast.success(`${made} unique tags ready`);
      }
    } else {
      toast.success(`${made} unique tags ready`);
    }
  }

  const generateBlank = useMutation({
    mutationFn: () => {
      const n = parseBatchSize(count);
      if (!n) throw new Error("Enter how many tags to print (1–100).");
      return generateTags({ data: { count: n } });
    },
    onSuccess: async (res) => {
      setPrintName(null);
      void qc.invalidateQueries({ queryKey: ["tags"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      await afterGenerate(
        res.tags.map((t) => t.id),
        "Nook blank tags",
        res.tags.length,
      );
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const generateForProduct = useMutation({
    mutationFn: () => {
      if (!productId) throw new Error("Pick a product");
      const n = parseBatchSize(productCount);
      if (!n) throw new Error("Enter how many tags to print (1–100).");
      return generateProductTags({ data: { productId, count: n } });
    },
    onSuccess: async (res) => {
      const product = products.data?.find((p) => p.id === productId);
      const label = product ? productTitle(product) : "product";
      setPrintName(product ? productTitle(product) : null);
      void qc.invalidateQueries();
      await afterGenerate(
        res.tags.map((t) => t.id),
        `Nook · ${label}`,
        res.tags.length,
      );
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const remove = useMutation({
    mutationFn: (tagId: string) => deleteTag({ data: { tagId } }),
    onSuccess: () => {
      toast.success("Tag deleted");
      void qc.invalidateQueries({ queryKey: ["tags"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      void qc.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const sheet = useMemo(() => {
    if (printIds) return printIds;
    if (mode === "blank") return blank.data?.map((t) => t.id).slice(0, 12) ?? [];
    return [];
  }, [printIds, blank.data, mode]);

  const selected = products.data?.find((p) => p.id === productId) ?? null;
  const managed = allTags.data ?? [];

  function applyStatus(next: TagStatus | "all") {
    setFilter(next);
    setMode("manage");
    void navigate({ search: next === "all" ? {} : { status: next } });
  }

  function exportExcel(range: { from: string; to: string }) {
    const rows = managed.filter((t) => inIsoRange(tagDay(t), range.from, range.to));
    if (!rows.length) {
      toast.error("No tags in that period");
      return;
    }
    downloadExcel(
      "nook-tags",
      "Tags",
      ["Tag ID", "Status", "Product", "Brand", "Size", "Category", "Batch", "Assigned at", "Sold at", "Created"],
      rows.map((t) => [
        t.id,
        t.status,
        t.product_name ?? "",
        t.brand ?? "",
        t.size_label ?? "",
        t.category_name ?? "",
        t.batch_id,
        t.assigned_at ? formatWhen(t.assigned_at) : "",
        t.sold_at ? formatWhen(t.sold_at) : "",
        t.created_at.slice(0, 10),
      ]),
    );
    toast.success("Tag spreadsheet downloaded");
  }

  return (
    <div className="space-y-6">
      <header className="no-print flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[0.7rem] uppercase tracking-[0.18em] text-muted">Labels</p>
          <h1 className="mt-1 font-display text-3xl font-semibold">Tag management</h1>
          <p className="mt-2 text-sm text-muted">Unique 6-character ids. One batch, up to 100 stickers. More than 40 downloads a PDF.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setMode("manage");
            }}
            placeholder="Search tag or product"
            aria-label="Search tags"
            className="w-48"
          />
          <ExcelReport onDownload={exportExcel} />
        </div>
      </header>

      <div className="no-print grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KpiPill
          label="All tags"
          value={(dash.data?.blank_tags ?? 0) + (dash.data?.in_stock ?? 0) + (dash.data?.sold ?? 0)}
          active={mode === "manage" && filter === "all"}
          onClick={() => applyStatus("all")}
        />
        <KpiPill
          label="Blank"
          value={dash.data?.blank_tags}
          active={filter === "blank"}
          onClick={() => applyStatus("blank")}
        />
        <KpiPill
          label="On floor"
          value={dash.data?.in_stock}
          active={filter === "assigned"}
          onClick={() => applyStatus("assigned")}
        />
        <KpiPill
          label="Sold"
          value={dash.data?.sold}
          active={filter === "sold"}
          onClick={() => applyStatus("sold")}
        />
      </div>

      <div className="no-print grid grid-cols-3 gap-2">
        {(
          [
            ["blank", "Blank QR", "Print, stick, assign later"],
            ["product", "By product", "QR already bound to a SKU"],
            ["manage", "Manage", "Search and delete tags"],
          ] as const
        ).map(([key, title, hint]) => (
          <button
            key={key}
            type="button"
            onClick={() => setMode(key)}
            className={`rounded-2xl px-3 py-3 text-left shadow-[var(--shadow-card)] ${
              mode === key ? "bg-accent text-accent-fg" : "bg-surface"
            }`}
          >
            <p className="font-display text-lg font-semibold">{title}</p>
            <p className={`mt-1 text-xs ${mode === key ? "text-accent-fg/70" : "text-muted"}`}>{hint}</p>
          </button>
        ))}
      </div>

      {mode === "blank" ? (
        <form
          className="no-print flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            generateBlank.mutate();
          }}
        >
          <div>
            <Label htmlFor="count">How many (max 100)</Label>
            <Input
              id="count"
              type="number"
              min={1}
              max={100}
              inputMode="numeric"
              placeholder=""
              value={count}
              onChange={(e) => setCount(batchSizeInput(e.target.value))}
              className="mt-1.5 w-28"
            />
          </div>
          <Button type="submit" disabled={generateBlank.isPending || !parseBatchSize(count)}>
            {generateBlank.isPending ? "Making…" : "Generate blank"}
          </Button>
          <Button type="button" variant="secondary" onClick={() => window.print()} disabled={sheet.length === 0}>
            <Printer className="size-4" />
            Print sheet
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={sheet.length === 0}
            onClick={() => void downloadQrPdf(sheet, "Nook tags")}
          >
            Download PDF
          </Button>
        </form>
      ) : null}

      {mode === "product" ? (
        <div className="no-print space-y-4">
          <p className="text-sm text-muted">Pick a product, then print tags already assigned to it.</p>
          <ul className="grid gap-2">
            {products.data?.map((p) => (
              <li key={p.id}>
                <ProductPick product={p} active={productId === p.id} onPick={() => setProductId(p.id)} />
              </li>
            ))}
          </ul>
          {adding ? (
            <QuickProduct
              categories={categories.data ?? []}
              onCancel={() => setAdding(false)}
              onCreated={(p) => {
                setProductId(p.id);
                setAdding(false);
                void qc.invalidateQueries({ queryKey: ["products"] });
              }}
            />
          ) : (
            <Button variant="secondary" onClick={() => setAdding(true)}>
              Add new product
            </Button>
          )}
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!productId) {
                toast.error("Pick a product first");
                return;
              }
              generateForProduct.mutate();
            }}
          >
            <div>
              <Label htmlFor="pc">How many (max 100)</Label>
              <Input
                id="pc"
                type="number"
                min={1}
                max={100}
                inputMode="numeric"
                placeholder=""
                value={productCount}
                onChange={(e) => setProductCount(batchSizeInput(e.target.value))}
                className="mt-1.5 w-28"
              />
            </div>
            <Button type="submit" disabled={generateForProduct.isPending || !productId || !parseBatchSize(productCount)}>
              {generateForProduct.isPending ? "Making…" : selected ? `Generate for ${productTitle(selected)}` : "Generate"}
            </Button>
            <Button type="button" variant="secondary" onClick={() => window.print()} disabled={sheet.length === 0}>
              <Printer className="size-4" />
              Print sheet
            </Button>
          </form>
        </div>
      ) : null}

      {mode === "manage" ? (
        <div className="no-print space-y-3">
          <div className="flex flex-wrap gap-2">
            {(["all", "blank", "assigned", "sold"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setFilter(s)}
                className={`h-9 rounded-full px-3 text-sm ${filter === s ? "bg-accent text-accent-fg" : "bg-surface shadow-[0_0_0_1px_var(--color-line)]"}`}
              >
                {s}
              </button>
            ))}
          </div>
          <ul className="grid gap-2">
            {managed.map((t) => (
              <li key={t.id}>
                <TagManageRow
                  tag={t}
                  products={products.data ?? []}
                  onDelete={() => remove.mutate(t.id)}
                  deleteBusy={remove.isPending}
                />
              </li>
            ))}
            {allTags.data && managed.length === 0 && <p className="text-sm text-muted">No tags match.</p>}
          </ul>
        </div>
      ) : null}

      {mode === "blank" && (
        <div className="no-print flex items-center gap-2 text-sm text-muted">
          <Badge>{blank.data?.length ?? 0} blank</Badge>
          {printIds && <span>Last batch on the sheet below.</span>}
        </div>
      )}

      {mode !== "manage" && (
        <div className="print-sheet">
          <div className="mb-4 hidden print:block">
            <p className="font-display text-2xl">Nook tags</p>
            <p className="text-sm">{printName ? printName : "Stick one per pack. Scan to register."}</p>
          </div>
          {sheet.length === 0 ? (
            <p className="no-print rounded-2xl bg-paper px-4 py-6 text-sm text-muted">
              {mode === "blank" ? "No blank tags yet. Generate a batch to print." : "Generate tags for a product to print."}
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 print:grid-cols-3 print:gap-6">
              {sheet.map((id) => (
                <div
                  key={id}
                  className="flex flex-col items-center rounded-2xl bg-surface px-3 py-4 shadow-[var(--shadow-card)] print:break-inside-avoid print:shadow-none print:ring-1 print:ring-black/20"
                >
                  <QrMark tagId={id} size={132} />
                  {printName && <p className="mt-1 text-center text-xs text-muted">{printName}</p>}
                  <p className="mt-1 text-[0.65rem] uppercase tracking-[0.16em] text-muted">{id}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function parseBatchSize(raw: string): number | null {
  if (!raw.trim()) return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 1) return null;
  return Math.min(100, Math.floor(n));
}

function batchSizeInput(raw: string): string {
  if (raw === "") return "";
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return "";
  const n = Number(digits);
  if (!Number.isFinite(n)) return "";
  return String(Math.min(100, n));
}

function tagDay(t: Tag): string {
  if (t.status === "sold") return t.sold_at || t.created_at;
  if (t.status === "assigned") return t.assigned_at || t.created_at;
  return t.created_at;
}

function TagManageRow({
  tag,
  products,
  onDelete,
  deleteBusy,
}: {
  tag: Tag;
  products: Product[];
  onDelete: () => void;
  deleteBusy: boolean;
}) {
  const qc = useQueryClient();
  const [assigning, setAssigning] = useState(false);
  const [q, setQ] = useState("");
  const assign = useMutation({
    mutationFn: (productId: string) => assignTag({ data: { tagId: tag.id, productId } }),
    onSuccess: (next) => {
      toast.success(`${next.id} assigned`);
      setAssigning(false);
      setQ("");
      void qc.invalidateQueries({ queryKey: ["tags"] });
      void qc.invalidateQueries({ queryKey: ["products"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });
  const needle = q.trim().toLowerCase();
  const matches = needle
    ? products.filter((p) =>
        `${p.name} ${p.brand} ${p.size_label} ${p.category_name} ${p.sku}`.toLowerCase().includes(needle),
      )
    : products;
  const canAssign = tag.status === "blank" || tag.status === "assigned";

  return (
    <Card className="p-0">
      <div className="flex items-center gap-3 px-4 py-3">
        <QrMark tagId={tag.id} size={48} />
        <div className="min-w-0 flex-1">
          <Link to="/p/$tagId" params={{ tagId: tag.id }} className="font-medium tracking-[0.12em]">
            {tag.id}
          </Link>
          <p className="text-xs text-muted">
            {tag.product_name ? productTitle({ name: tag.product_name, brand: tag.brand }) : "Unassigned"}
            {tag.size_label ? ` · ${tag.size_label}` : ""} · {tag.batch_id}
          </p>
        </div>
        <Badge tone={tag.status}>{tag.status}</Badge>
        {canAssign && (
          <Button
            type="button"
            variant={assigning ? "primary" : "secondary"}
            className="h-9 px-3 text-xs"
            onClick={() => setAssigning((v) => !v)}
          >
            {assigning ? "Close" : tag.status === "blank" ? "Assign" : "Reassign"}
          </Button>
        )}
        {tag.status !== "sold" && <DeleteTagButton tagId={tag.id} onDelete={onDelete} busy={deleteBusy} />}
      </div>
      {assigning && (
        <div className="space-y-2 border-t border-line px-4 py-3">
          <p className="text-sm text-muted">Pick a product for {tag.id}.</p>
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, brand or size"
            aria-label="Search products to assign"
          />
          <ul className="grid max-h-64 gap-1 overflow-y-auto">
            {matches.slice(0, 40).map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between rounded-lg bg-paper px-3 py-2 text-left text-sm hover:bg-surface"
                  disabled={assign.isPending}
                  onClick={() => assign.mutate(p.id)}
                >
                  <span>
                    <span className="font-medium">{productTitle(p)}</span>
                    <span className="block text-xs text-muted">
                      {p.size_label || p.material}
                      {p.brand ? ` · ${p.brand}` : ""} · {p.stock} in store
                    </span>
                  </span>
                  <span className="tabular-nums text-xs">{formatMoney(p.price_cents)}</span>
                </button>
              </li>
            ))}
            {matches.length === 0 && <p className="px-1 py-2 text-sm text-muted">No product matches.</p>}
          </ul>
        </div>
      )}
    </Card>
  );
}

function DeleteTagButton({ tagId, onDelete, busy }: { tagId: string; onDelete: () => void; busy: boolean }) {
  const [sure, setSure] = useState(false);
  return (
    <button
      type="button"
      className={`grid size-9 place-items-center rounded-md ${sure ? "bg-danger-bg text-danger" : "text-muted hover:text-danger"}`}
      aria-label={sure ? `Confirm delete ${tagId}` : `Delete ${tagId}`}
      disabled={busy}
      onClick={() => {
        if (!sure) {
          setSure(true);
          return;
        }
        onDelete();
      }}
    >
      <Trash2 className="size-4" />
    </button>
  );
}

function ProductPick({ product, active, onPick }: { product: Product; active: boolean; onPick: () => void }) {
  return (
    <button type="button" onClick={onPick} className="w-full text-left">
      <Card className={`flex items-center justify-between gap-3 ${active ? "bg-accent text-accent-fg" : ""}`}>
        <div className="min-w-0">
          <p className="font-medium">{productTitle(product)}</p>
          <p className={`text-xs ${active ? "text-accent-fg/70" : "text-muted"}`}>
            {product.category_name} · {product.size_label || product.material} · {product.stock} in store
          </p>
        </div>
        <p className="text-sm tabular-nums">{formatMoney(product.price_cents)}</p>
      </Card>
    </button>
  );
}

function QuickProduct({
  categories,
  onCreated,
  onCancel,
}: {
  categories: { id: string; name: string }[];
  onCreated: (p: Product) => void;
  onCancel: () => void;
}) {
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [size, setSize] = useState("");
  const [price, setPrice] = useState("");
  const create = useMutation({
    mutationFn: () =>
      createProduct({
        data: { category_id: categoryId, name, brand, size_label: size, price_rupees: Number(price), material: size },
      }),
    onSuccess: onCreated,
    onError: (err: Error) => toast.error(err.message),
  });
  return (
    <form
      className="space-y-3 rounded-2xl bg-paper p-4"
      onSubmit={(e) => {
        e.preventDefault();
        create.mutate();
      }}
    >
      <p className="font-display text-lg font-semibold">New product</p>
      <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Atta" required />
      <div className="grid grid-cols-2 gap-2">
        <Input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Brand" />
        <Input value={size} onChange={(e) => setSize(e.target.value)} placeholder="5 kg" />
      </div>
      <Input inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, ""))} placeholder="Price ₹" required />
      <div>
        <Label>Category</Label>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategoryId(c.id)}
              className={`h-9 rounded-full px-3 text-sm ${categoryId === c.id ? "bg-accent text-accent-fg" : "bg-surface"}`}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={create.isPending || !name || !price || !categoryId}>
          Save product
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
