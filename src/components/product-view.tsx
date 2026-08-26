import { Link } from "@tanstack/react-router";
import { ScanLine, ShoppingBag } from "lucide-react";
import type { Product, Tag } from "@/lib/types";
import { formatMoney, productTitle } from "@/lib/format";
import { useCart } from "@/lib/cart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { QrMark } from "@/components/qr-mark";
import { toast } from "sonner";

export function ProductView({ tag, staff }: { tag: Tag; staff?: boolean }) {
  const add = useCart((s) => s.add);
  const inCart = useCart((s) => s.items.some((i) => i.tagId === tag.id));

  if (tag.status === "blank") {
    return (
      <div className="mx-auto max-w-md space-y-6 peg-enter">
        <div className="flex justify-center">
          <QrMark tagId={tag.id} size={168} />
        </div>
        <div className="text-center">
          <Badge>Blank tag</Badge>
          <h1 className="mt-3 font-display text-3xl font-semibold">Not assigned yet</h1>
          <p className="mt-2 text-sm text-muted">Stick this on a product, then register it from the floor.</p>
        </div>
        {staff && (
          <Button asChild size="lg" className="w-full">
            <Link to="/admin/assign/$tagId" params={{ tagId: tag.id }}>
              Assign this QR
            </Link>
          </Button>
        )}
      </div>
    );
  }

  function addToCart() {
    if (!tag.product_id || tag.price_cents == null) return;
    const result = add({
      tagId: tag.id,
      productId: tag.product_id,
      name: tag.product_name ?? "Item",
      brand: tag.brand ?? "",
      size_label: tag.size_label ?? "",
      category: tag.category_name ?? "",
      price_cents: tag.price_cents,
      material: tag.material ?? "",
      color_label: tag.color_label ?? "",
      image_url: tag.image_url ?? "",
    });
    if (!result.ok) toast.error(result.reason);
    else toast.success("Added to cart");
  }

  const title = productTitle({ name: tag.product_name ?? "Item", brand: tag.brand });

  return (
    <div className="mx-auto max-w-md space-y-6 peg-enter">
      <HangFace
        category={tag.category_name ?? "Grocery"}
        name={title}
        price={tag.price_cents ?? 0}
        pack={tag.size_label || tag.material}
        image={tag.image_url}
      />
      <div>
        <div className="flex items-center gap-2">
          <Badge tone={tag.status === "sold" ? "sold" : "assigned"}>
            {tag.status === "sold" ? "Sold" : "In store"}
          </Badge>
          <span className="text-xs tracking-[0.16em] text-muted">{tag.id}</span>
        </div>
        <p className="mt-1 text-sm text-muted">
          {tag.category_name}
          {tag.brand ? ` · ${tag.brand}` : ""}
          {tag.size_label ? ` · ${tag.size_label}` : tag.material ? ` · ${tag.material}` : ""}
        </p>
        {tag.description && <p className="mt-4 text-sm leading-relaxed text-ink/80">{tag.description}</p>}
      </div>

      {tag.status === "sold" ? (
        <p className="rounded-xl bg-paper px-4 py-3 text-sm text-muted">This pack has already been billed. Scan another tag.</p>
      ) : (
        <div className="grid gap-2">
          <Button size="lg" className="w-full" onClick={addToCart} disabled={inCart}>
            <ShoppingBag className="size-4" />
            {inCart ? "In cart" : `Add to cart · ${formatMoney(tag.price_cents ?? 0)}`}
          </Button>
          {inCart && (
            <Button asChild size="lg" variant="secondary" className="w-full">
              <Link to="/shop/cart">View cart</Link>
            </Button>
          )}
          <Button asChild variant="ghost" className="w-full">
            <Link to="/shop">
              <ScanLine className="size-4" />
              Scan another
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}

export function CatalogProductView({
  product,
  onAdd,
  busy,
}: {
  product: Product;
  onAdd: () => void;
  busy?: boolean;
}) {
  const inCartCount = useCart((s) => s.items.filter((i) => i.productId === product.id).length);
  const out = product.stock <= 0;

  return (
    <div className="mx-auto max-w-md space-y-6 peg-enter">
      <HangFace
        category={product.category_name}
        name={productTitle(product)}
        price={product.price_cents}
        pack={product.size_label || product.material}
        image={product.image_url}
      />
      <div>
        <div className="flex items-center gap-2">
          <Badge tone={out ? "sold" : "assigned"}>{out ? "Out of stock" : `${product.stock} in store`}</Badge>
          {product.sku ? <span className="text-xs tracking-[0.16em] text-muted">{product.sku}</span> : null}
        </div>
        <p className="mt-1 text-sm text-muted">
          {product.brand}
          {product.size_label ? ` · ${product.size_label}` : product.material ? ` · ${product.material}` : ""}
        </p>
        {product.description && <p className="mt-4 text-sm leading-relaxed text-ink/80">{product.description}</p>}
      </div>
      <div className="grid gap-2">
        <Button size="lg" className="w-full" onClick={onAdd} disabled={out || busy}>
          <ShoppingBag className="size-4" />
          {out ? "Out of stock" : busy ? "Adding…" : `Add to cart · ${formatMoney(product.price_cents)}`}
        </Button>
        {inCartCount > 0 && (
          <Button asChild size="lg" variant="secondary" className="w-full">
            <Link to="/shop/cart">View cart · {inCartCount} of this</Link>
          </Button>
        )}
      </div>
    </div>
  );
}

export function HangFace({
  category,
  name,
  price,
  pack,
  image,
}: {
  category: string;
  name: string;
  price: number;
  pack?: string | null;
  image?: string | null;
}) {
  return (
    <div className="relative mx-auto w-full max-w-xs">
      <div className="mx-auto mb-[-10px] size-8 rounded-full bg-bg shadow-[inset_0_0_0_6px_var(--color-accent)]" />
      <div className="relative overflow-hidden rounded-[28px] bg-accent text-accent-fg shadow-[var(--shadow-float)]">
        {image ? (
          <img src={image} alt={name} className="aspect-[3/4] w-full object-cover" />
        ) : null}
        <div className={image ? "absolute inset-x-0 bottom-0 bg-gradient-to-t from-accent via-accent/85 to-transparent px-6 pb-7 pt-16" : "px-6 pb-7 pt-8"}>
          <p className="text-[0.68rem] uppercase tracking-[0.22em] text-accent-fg/70">{category}</p>
          <h1 className="mt-2 font-display text-[1.85rem] font-semibold leading-[1.15]">{name}</h1>
          {pack ? <p className="mt-2 text-sm text-accent-fg/70">{pack}</p> : null}
          <p className="mt-5 font-display text-2xl tabular-nums">{formatMoney(price)}</p>
        </div>
      </div>
    </div>
  );
}
