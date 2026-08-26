import { Link } from "@tanstack/react-router";
import type { Product } from "@/lib/types";
import { formatMoney, productTitle } from "@/lib/format";
import { Badge } from "@/components/ui/badge";

export function ProductCard({ product }: { product: Product }) {
  const out = product.stock <= 0;
  return (
    <Link
      to="/shop/item/$productId"
      params={{ productId: product.id }}
      className="flex gap-3 rounded-2xl bg-surface p-3 shadow-[var(--shadow-card)] transition-transform duration-150 active:scale-[0.98]"
    >
      {product.image_url ? (
        <img
          src={product.image_url}
          alt={productTitle(product)}
          className="h-24 w-20 shrink-0 rounded-xl object-cover"
        />
      ) : null}
      <div className="min-w-0 flex-1 py-0.5">
        <p className="text-[0.65rem] uppercase tracking-[0.16em] text-muted">{product.category_name}</p>
        <h3 className="mt-1 font-display text-xl font-semibold leading-tight">{productTitle(product)}</h3>
        <p className="mt-1 text-sm text-muted">
          {product.size_label || product.material}
          {product.brand ? ` · ${product.brand}` : ""}
        </p>
        <div className="mt-3 flex items-center justify-between">
          <p className="font-display text-lg tabular-nums">{formatMoney(product.price_cents)}</p>
          <Badge tone={out ? "sold" : product.stock <= product.low_stock_at ? "warn" : "assigned"}>
            {out ? "Out" : `${product.stock} in store`}
          </Badge>
        </div>
      </div>
    </Link>
  );
}
