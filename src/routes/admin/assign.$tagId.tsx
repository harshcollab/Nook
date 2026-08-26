import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { assignTag, createCategory, createProduct, listCategories, listProducts, lookupTag } from "@/lib/server/inventory";
import { formatMoney, productTitle } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { QrMark } from "@/components/qr-mark";
import type { Product } from "@/lib/types";

export const Route = createFileRoute("/admin/assign/$tagId")({
  component: AssignPage,
});

function AssignPage() {
  const { tagId } = Route.useParams();
  const id = tagId.toUpperCase();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const tag = useQuery({
    queryKey: ["tag", id],
    queryFn: () => lookupTag({ data: { id } }),
  });
  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: () => listCategories(),
  });

  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCat, setNewCat] = useState("");
  const [creating, setCreating] = useState(false);

  const products = useQuery({
    queryKey: ["products", categoryId],
    queryFn: () => listProducts({ data: { categoryId: categoryId ?? undefined } }),
    enabled: Boolean(categoryId),
  });

  const addCat = useMutation({
    mutationFn: () => createCategory({ data: { name: newCat } }),
    onSuccess: (cat) => {
      setCategoryId(cat.id);
      setAddingCategory(false);
      setNewCat("");
      void qc.invalidateQueries({ queryKey: ["categories"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const assign = useMutation({
    mutationFn: (productId: string) => assignTag({ data: { tagId: id, productId } }),
    onSuccess: () => {
      void qc.invalidateQueries();
      toast.success(`${id} assigned`);
      void navigate({ to: "/admin/scan" });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (tag.isLoading) return <div className="peg-shimmer h-48 rounded-2xl" />;
  if (!tag.data) {
    return (
      <div className="space-y-3">
        <h1 className="font-display text-2xl">Tag not found</h1>
        <p className="text-sm text-muted">Print this code first, then assign it.</p>
        <Button asChild variant="secondary">
          <Link to="/admin/tags" search={{}}>Print tags</Link>
        </Button>
      </div>
    );
  }
  if (tag.data.status !== "blank") {
    return (
      <div className="space-y-3">
        <h1 className="font-display text-2xl">Already registered</h1>
        <p className="text-sm text-muted">
          {id} is {tag.data.status}.
        </p>
        <Button asChild>
          <Link to="/p/$tagId" params={{ tagId: id }}>
            View product
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[0.7rem] uppercase tracking-[0.18em] text-muted">Assign QR</p>
          <h1 className="mt-1 font-display text-3xl font-semibold">Register this product</h1>
          <p className="mt-2 text-sm text-muted">Pick a type, or add a new one, then bind {id}.</p>
        </div>
        <QrMark tagId={id} size={88} />
      </header>

      <section className="space-y-2">
        <h2 className="text-[0.7rem] font-medium uppercase tracking-[0.16em] text-muted">Category</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {categories.data?.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setCategoryId(c.id);
                setCreating(false);
              }}
              className={`h-14 rounded-xl px-3 text-left text-sm font-medium shadow-[var(--shadow-card)] transition-transform active:scale-[0.98] ${
                categoryId === c.id ? "bg-accent text-accent-fg" : "bg-surface"
              }`}
            >
              {c.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setAddingCategory(true)}
            className="h-14 rounded-xl bg-paper px-3 text-sm text-muted shadow-[var(--shadow-card)]"
          >
            + New
          </button>
        </div>
        {addingCategory && (
          <form
            className="flex gap-2 pt-1"
            onSubmit={(e) => {
              e.preventDefault();
              if (newCat.trim()) addCat.mutate();
            }}
          >
            <Input value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="Category name" />
            <Button type="submit" disabled={addCat.isPending}>
              Add
            </Button>
          </form>
        )}
      </section>

      {categoryId && (
        <section className="space-y-2 peg-enter">
          <h2 className="text-[0.7rem] font-medium uppercase tracking-[0.16em] text-muted">Type</h2>
          <div className="grid gap-2">
            {products.data?.map((p) => (
              <ProductChoice key={p.id} product={p} busy={assign.isPending} onAssign={() => assign.mutate(p.id)} />
            ))}
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="h-14 rounded-xl bg-paper px-4 text-left text-sm text-muted shadow-[var(--shadow-card)]"
            >
              + Add a new type
            </button>
          </div>
        </section>
      )}

      {creating && categoryId && (
        <NewProductForm
          categoryId={categoryId}
          onCreated={(p) => {
            setCreating(false);
            void qc.invalidateQueries({ queryKey: ["products"] });
            assign.mutate(p.id);
          }}
        />
      )}
    </div>
  );
}

function ProductChoice({ product, busy, onAssign }: { product: Product; busy: boolean; onAssign: () => void }) {
  return (
    <Card className="flex items-center gap-3">
      {product.image_url ? (
        <img src={product.image_url} alt="" className="size-12 shrink-0 rounded-lg object-cover" />
      ) : null}
      <div className="min-w-0 flex-1">
        <p className="font-medium">{productTitle(product)}</p>
        <p className="text-xs text-muted">
          {formatMoney(product.price_cents)} · {product.size_label || product.material} · {product.stock} on floor
        </p>
      </div>
      <Button size="md" onClick={onAssign} disabled={busy}>
        Assign
      </Button>
    </Card>
  );
}

function NewProductForm({ categoryId, onCreated }: { categoryId: string; onCreated: (p: Product) => void }) {
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [size, setSize] = useState("");
  const [price, setPrice] = useState("");
  const [sku, setSku] = useState("");
  const [description, setDescription] = useState("");

  const create = useMutation({
    mutationFn: () =>
      createProduct({
        data: {
          category_id: categoryId,
          name,
          brand,
          size_label: size,
          sku,
          price_rupees: Number(price),
          material: size,
          description,
        },
      }),
    onSuccess: onCreated,
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <form
      className="space-y-3 rounded-2xl bg-surface p-4 shadow-[var(--shadow-card)] peg-enter"
      onSubmit={(e) => {
        e.preventDefault();
        create.mutate();
      }}
    >
      <h3 className="font-display text-lg font-semibold">New type details</h3>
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
          <Input
            id="p"
            className="mt-1.5"
            inputMode="numeric"
            value={price}
            onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, ""))}
            required
          />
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
      <Button type="submit" className="w-full" disabled={create.isPending || !name || !price}>
        {create.isPending ? "Saving…" : "Save and assign this QR"}
      </Button>
    </form>
  );
}
