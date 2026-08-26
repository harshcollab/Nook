import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  assignNextBlank,
  createCategory,
  createProduct,
  deleteProduct,
  listCategories,
  listProducts,
  listTags,
  unassignTag,
  updateProduct,
} from "@/lib/server/inventory";
import {
  brandFolders,
  filterCatalog,
  nameFolders,
  sizeFolders,
  stockFilter,
  uniqueNames,
} from "@/lib/browse";
import { downloadExcel } from "@/lib/csv";
import { formatMoney, productTitle } from "@/lib/format";
import { inIsoRange } from "@/lib/range";
import { readImageFile } from "@/lib/image-file";
import { useStaff } from "@/hooks/use-staff";
import type { Product } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { KpiPill } from "@/components/kpi-pill";
import { ExcelReport } from "@/components/date-range";
import { NestBack, NestFolders, NestTrail } from "@/components/nest-folder";

type StockView = "all" | "in" | "low" | "out" | "sold";

export const Route = createFileRoute("/admin/products")({
  component: Catalog,
  validateSearch: (raw: Record<string, unknown>): { q?: string; low?: boolean; stock?: StockView } => ({
    ...(typeof raw.q === "string" ? { q: raw.q } : {}),
    ...(raw.low === true || raw.low === "1" || raw.low === "true" ? { low: true as const } : {}),
    ...(raw.stock === "in" || raw.stock === "low" || raw.stock === "out" || raw.stock === "sold" || raw.stock === "all"
      ? { stock: raw.stock }
      : {}),
  }),
});

function Catalog() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/admin/products" });
  const stock: StockView = search.stock ?? (search.low ? "low" : "all");
  const [q, setQ] = useState(search.q ?? "");
  const [name, setName] = useState(search.q && !search.low && !search.stock ? search.q : "");
  const [size, setSize] = useState("");
  const [brand, setBrand] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Product | null>(null);
  const [adding, setAdding] = useState(false);
  const [categoryId, setCategoryId] = useState("");
  const staff = useStaff();

  const categories = useQuery({ queryKey: ["categories"], queryFn: () => listCategories() });
  const products = useQuery({
    queryKey: ["products", "all"],
    queryFn: () => listProducts({ data: {} }),
  });

  const all = products.data ?? [];
  const byCategory = categoryId ? all.filter((p) => p.category_id === categoryId) : all;
  const byStock = stockFilter(byCategory, stock);
  const browsing = q.trim().length > 0;
  const searched = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return byStock;
    return byStock.filter((p) =>
      `${p.name} ${p.brand} ${p.size_label} ${p.category_name} ${p.sku}`.toLowerCase().includes(needle),
    );
  }, [byStock, q]);

  const names = uniqueNames(searched);
  const activeName = names.includes(name) ? name : "";
  const activeSize = activeName && sizeFolders(searched, activeName).some((f) => f.key === size) ? size : "";
  const activeBrand =
    activeName && activeSize && brandFolders(searched, activeName, activeSize).some((f) => f.key === brand)
      ? brand
      : "";

  const nest = stock === "all" && !browsing;
  const leaf = Boolean(activeName && activeSize && activeBrand);
  const visible = nest
    ? leaf
      ? filterCatalog(searched, activeName, activeSize, activeBrand)
      : []
    : searched;

  const kpis = {
    all: byCategory.length,
    in: byCategory.filter((p) => p.stock > 0).length,
    low: byCategory.filter((p) => p.stock > 0 && p.stock <= p.low_stock_at).length,
    out: byCategory.filter((p) => p.stock <= 0).length,
    sold: byCategory.filter((p) => p.sold > 0).length,
  };

  function setStock(next: StockView) {
    setName("");
    setSize("");
    setBrand("");
    if (next === "all") setQ("");
    void navigate({
      search: {
        ...(next !== "all" ? { stock: next } : {}),
      },
    });
  }

  function resetTo(level: "root" | "name" | "size") {
    if (level === "root") {
      setName("");
      setSize("");
      setBrand("");
      return;
    }
    if (level === "name") {
      setSize("");
      setBrand("");
      return;
    }
    setBrand("");
  }

  function exportExcel(range: { from: string; to: string }) {
    const rows = searched.filter((p) => inIsoRange(p.created_at, range.from, range.to));
    if (!rows.length) {
      toast.error("Nothing in that date range");
      return;
    }
    downloadExcel(
      "nook-catalog",
      "Catalog",
      ["Name", "Brand", "Size", "Category", "SKU", "Price ₹", "In store", "Sold", "Added"],
      rows.map((p) => [
        p.name,
        p.brand,
        p.size_label,
        p.category_name,
        p.sku,
        p.price_cents / 100,
        p.stock,
        p.sold,
        p.created_at.slice(0, 10),
      ]),
    );
    toast.success("Catalog spreadsheet downloaded");
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[0.7rem] uppercase tracking-[0.18em] text-muted">Stock</p>
          <h1 className="mt-1 font-display text-3xl font-semibold">Catalog</h1>
          <p className="mt-2 text-sm text-muted">Open a product, then size, then brand. KPIs filter the shelf.</p>
        </div>
        <ExcelReport onDownload={exportExcel} />
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <KpiPill label="SKUs" value={kpis.all} active={stock === "all" && !browsing} onClick={() => setStock("all")} />
        <KpiPill label="In store" value={kpis.in} active={stock === "in"} onClick={() => setStock("in")} />
        <KpiPill label="Low stock" value={kpis.low} active={stock === "low"} onClick={() => setStock("low")} />
        <KpiPill label="Out" value={kpis.out} active={stock === "out"} onClick={() => setStock("out")} />
        <KpiPill label="Sold" value={kpis.sold} active={stock === "sold"} onClick={() => setStock("sold")} />
      </div>

      <div className="flex flex-wrap gap-2">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, brand, size or SKU"
          aria-label="Search catalog"
          className="max-w-md"
        />
      </div>

      {categories.data && categories.data.length > 1 ? (
        <div className="flex flex-wrap gap-2">
          <FilterChip
            active={!categoryId}
            onClick={() => setCategoryId("")}
          >
            All aisles
          </FilterChip>
          {categories.data.map((c) => (
            <FilterChip key={c.id} active={categoryId === c.id} onClick={() => setCategoryId(c.id)}>
              {c.name}
            </FilterChip>
          ))}
        </div>
      ) : null}

      {nest ? (
        <NestTrail
          crumbs={[
            { label: "Catalog", onClick: () => resetTo("root") },
            ...(activeName ? [{ label: activeName, onClick: () => resetTo("name") }] : []),
            ...(activeSize ? [{ label: activeSize, onClick: () => resetTo("size") }] : []),
            ...(activeBrand ? [{ label: activeBrand }] : []),
          ]}
        />
      ) : (
        <p className="text-sm text-muted">
          {stock === "sold"
            ? "Products that have sold at least one pack."
            : stock === "low"
              ? "Below the shelf floor."
              : stock === "out"
                ? "Nothing on the floor."
                : stock === "in"
                  ? "SKUs with stock on the floor."
                  : "Matching SKUs."}
        </p>
      )}

      {products.isLoading && <div className="peg-shimmer h-24 rounded-2xl" />}

      {nest && !activeName && <NestFolders items={nameFolders(searched)} onPick={(key) => { setName(key); setSize(""); setBrand(""); }} />}

      {nest && activeName && !activeSize && (
        <>
          <NestBack label="All products" onClick={() => resetTo("root")} />
          <p className="text-sm text-muted">How much {activeName.toLowerCase()}?</p>
          <NestFolders
            items={sizeFolders(searched, activeName)}
            onPick={(key) => {
              setSize(key);
              setBrand("");
            }}
          />
        </>
      )}

      {nest && activeName && activeSize && !activeBrand && (
        <>
          <NestBack label={activeName} onClick={() => resetTo("name")} />
          <p className="text-sm text-muted">
            Which brand for {activeSize} {activeName.toLowerCase()}?
          </p>
          <NestFolders items={brandFolders(searched, activeName, activeSize)} onPick={(key) => setBrand(key)} />
        </>
      )}

      <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">
        {nest && leaf ? (
          <li className="lg:col-span-2">
            <NestBack label={activeSize} onClick={() => resetTo("size")} />
          </li>
        ) : null}
        {visible.map((p) => (
          <li key={p.id}>
            {editing?.id === p.id ? (
              <ProductEditor
                product={p}
                categories={categories.data ?? []}
                onCancel={() => setEditing(null)}
                onSaved={() => setEditing(null)}
              />
            ) : (
              <ProductRow
                product={p}
                open={openId === p.id}
                onToggle={() => setOpenId(openId === p.id ? null : p.id)}
                canAssign={staff.can("scan") || staff.can("tags")}
                canEdit={staff.can("catalog")}
                onEdit={() => setEditing(p)}
              />
            )}
          </li>
        ))}
        {products.data && !nest && visible.length === 0 && (
          <p className="rounded-2xl bg-paper px-4 py-6 text-sm text-muted">Nothing matches.</p>
        )}
      </ul>

      {staff.can("catalog") ? (
        adding ? (
          <ProductEditor
            categories={categories.data ?? []}
            defaultName={activeName}
            defaultSize={activeSize}
            onCancel={() => setAdding(false)}
            onSaved={() => setAdding(false)}
          />
        ) : (
          <Button variant="secondary" onClick={() => setAdding(true)}>
            Add product
          </Button>
        )
      ) : null}
    </div>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`h-10 rounded-full px-4 text-sm font-medium transition-colors ${
        active ? "bg-accent text-accent-fg" : "bg-surface text-ink shadow-[0_0_0_1px_var(--color-line)]"
      }`}
      data-chip={children}
    >
      {children}
    </button>
  );
}

function ProductRow({
  product,
  open,
  onToggle,
  canAssign,
  canEdit,
  onEdit,
}: {
  product: Product;
  open: boolean;
  onToggle: () => void;
  canAssign: boolean;
  canEdit: boolean;
  onEdit: () => void;
}) {
  const qc = useQueryClient();
  const tags = useQuery({
    queryKey: ["tags", "product", product.id],
    queryFn: () => listTags({ data: { productId: product.id, limit: 40 } }),
    enabled: open,
  });
  const restock = useMutation({
    mutationFn: () => assignNextBlank({ data: { productId: product.id } }),
    onSuccess: (tag) => {
      toast.success(`Assigned ${tag.id}`);
      void qc.invalidateQueries();
    },
    onError: (err: Error) => toast.error(err.message),
  });
  const drop = useMutation({
    mutationFn: (tagId: string) => unassignTag({ data: { tagId } }),
    onSuccess: () => {
      void qc.invalidateQueries();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Card className="p-0">
      <div className="flex w-full items-center gap-3 px-4 py-3">
        <button type="button" onClick={onToggle} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          {product.image_url ? (
            <img src={product.image_url} alt="" className="size-12 shrink-0 rounded-lg object-cover" />
          ) : null}
          <div className="min-w-0 flex-1">
            <p className="font-medium">{productTitle(product)}</p>
            <p className="text-xs text-muted">
              {product.category_name}
              {product.size_label ? ` · ${product.size_label}` : ""}
              {product.brand ? ` · ${product.brand}` : ""}
            </p>
          </div>
          <p className="text-sm tabular-nums">{formatMoney(product.price_cents)}</p>
          <Badge tone={product.stock <= product.low_stock_at ? "warn" : "assigned"}>{product.stock} in store</Badge>
          {product.sold > 0 ? <Badge tone="sold">{product.sold} sold</Badge> : null}
        </button>
        {canEdit && (
          <>
            <button type="button" onClick={onEdit} className="grid size-9 shrink-0 place-items-center rounded-md text-muted hover:bg-paper hover:text-ink" aria-label="Edit product">
              <Pencil className="size-4" />
            </button>
            <DeleteProductButton product={product} />
          </>
        )}
      </div>
      {open && (
        <div className="space-y-3 border-t border-line px-4 py-3">
          {product.description && <p className="text-sm text-muted">{product.description}</p>}
          {canAssign && (
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => restock.mutate()} disabled={restock.isPending}>
                {restock.isPending ? "Assigning…" : "Assign next blank tag"}
              </Button>
              <Button asChild variant="secondary">
                <Link to="/admin/scan">Scan instead</Link>
              </Button>
            </div>
          )}
          <ul className="grid gap-1.5">
            {tags.data?.map((t) => (
              <li key={t.id} className="flex items-center justify-between rounded-lg bg-paper px-3 py-2 text-sm">
                <Link to="/p/$tagId" params={{ tagId: t.id }} className="tracking-[0.12em]">
                  {t.id}
                </Link>
                <span className="flex items-center gap-2">
                  <Badge tone={t.status}>{t.status}</Badge>
                  {canAssign && t.status === "assigned" && (
                    <button type="button" className="text-xs text-muted hover:text-danger" onClick={() => drop.mutate(t.id)}>
                      Unassign
                    </button>
                  )}
                </span>
              </li>
            ))}
            {tags.data && tags.data.length === 0 && <p className="text-sm text-muted">No tags on this product yet.</p>}
          </ul>
        </div>
      )}
    </Card>
  );
}

function DeleteProductButton({ product }: { product: Product }) {
  const qc = useQueryClient();
  const [sure, setSure] = useState(false);
  const remove = useMutation({
    mutationFn: () => deleteProduct({ data: { id: product.id } }),
    onSuccess: () => {
      toast.success("Product deleted");
      void qc.invalidateQueries({ queryKey: ["products"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      void qc.invalidateQueries({ queryKey: ["tags"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });
  const blocked = product.sold > 0;
  return (
    <button
      type="button"
      className={`grid size-9 shrink-0 place-items-center rounded-md ${
        sure ? "bg-danger-bg text-danger" : "text-muted hover:bg-paper hover:text-danger"
      }`}
      aria-label={blocked ? "Cannot delete a product with sold packs" : sure ? `Confirm delete ${productTitle(product)}` : `Delete ${productTitle(product)}`}
      disabled={remove.isPending}
      title={blocked ? "Sold packs stay on bills" : undefined}
      onClick={() => {
        if (blocked) {
          toast.error("Sold packs stay on bills. Cancel those bills first.");
          return;
        }
        if (!sure) {
          setSure(true);
          return;
        }
        remove.mutate();
      }}
    >
      <Trash2 className="size-4" />
    </button>
  );
}

function ProductEditor({
  product,
  categories,
  defaultName,
  defaultSize,
  onCancel,
  onSaved,
}: {
  product?: Product;
  categories: { id: string; name: string }[];
  defaultName?: string;
  defaultSize?: string;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const qc = useQueryClient();
  const [categoryId, setCategoryId] = useState(product?.category_id ?? categories[0]?.id ?? "");
  const [newCat, setNewCat] = useState("");
  const [name, setName] = useState(product?.name ?? defaultName ?? "");
  const [brand, setBrand] = useState(product?.brand ?? "");
  const [size, setSize] = useState(product?.size_label ?? defaultSize ?? "");
  const [price, setPrice] = useState(product ? String(product.price_cents / 100) : "");
  const [sku, setSku] = useState(product?.sku ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [image, setImage] = useState(product?.image_url ?? "");

  const addCat = useMutation({
    mutationFn: () => createCategory({ data: { name: newCat } }),
    onSuccess: (cat) => {
      setCategoryId(cat.id);
      setNewCat("");
      void qc.invalidateQueries({ queryKey: ["categories"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const save = useMutation({
    mutationFn: () =>
      product
        ? updateProduct({
            data: {
              id: product.id,
              category_id: categoryId,
              name,
              brand,
              size_label: size,
              sku,
              price_rupees: Number(price),
              material: size,
              description,
              image_url: image,
            },
          })
        : createProduct({
            data: {
              category_id: categoryId,
              name,
              brand,
              size_label: size,
              sku,
              price_rupees: Number(price),
              material: size,
              description,
              image_url: image,
            },
          }),
    onSuccess: () => {
      toast.success(product ? "Product updated" : "Product added to catalog");
      void qc.invalidateQueries({ queryKey: ["products"] });
      onSaved();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <form
      className="space-y-3 rounded-2xl bg-surface p-4 shadow-[var(--shadow-card)]"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <h3 className="font-display text-lg font-semibold">{product ? "Edit product" : "New product"}</h3>
      <div className="flex flex-wrap gap-2">
        {categories.map((c) => (
          <FilterChip key={c.id} active={categoryId === c.id} onClick={() => setCategoryId(c.id)}>
            {c.name}
          </FilterChip>
        ))}
      </div>
      <div className="flex gap-2">
        <Input value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="New category" />
        <Button type="button" variant="secondary" disabled={!newCat.trim() || addCat.isPending} onClick={() => addCat.mutate()}>
          Add
        </Button>
      </div>
      <div>
        <Label htmlFor="photo">Primary photo</Label>
        <div className="mt-1.5 flex items-center gap-3">
          {image ? <img src={image} alt="" className="size-16 rounded-lg object-cover" /> : <div className="size-16 rounded-lg bg-paper" />}
          <Input
            id="photo"
            type="file"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              void readImageFile(file)
                .then(setImage)
                .catch((err) => toast.error(err instanceof Error ? err.message : "Could not use that photo"));
            }}
          />
        </div>
      </div>
      <div>
        <Label htmlFor="n">Name</Label>
        <Input id="n" className="mt-1.5" value={name} onChange={(e) => setName(e.target.value)} placeholder="Atta" required />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="b">Brand</Label>
          <Input id="b" className="mt-1.5" value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Aashirvaad" />
        </div>
        <div>
          <Label htmlFor="z">Size</Label>
          <Input id="z" className="mt-1.5" value={size} onChange={(e) => setSize(e.target.value)} placeholder="5 kg" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="p">Price (₹)</Label>
          <Input id="p" className="mt-1.5" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, ""))} required />
        </div>
        <div>
          <Label htmlFor="s">SKU</Label>
          <Input id="s" className="mt-1.5" value={sku} onChange={(e) => setSku(e.target.value)} />
        </div>
      </div>
      <div>
        <Label htmlFor="d">Notes</Label>
        <Textarea id="d" className="mt-1.5" value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>
      <div className="flex gap-2">
        <Button type="submit" className="flex-1" disabled={save.isPending || !name || !price || !categoryId}>
          {save.isPending ? "Saving…" : product ? "Save changes" : "Save product"}
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

