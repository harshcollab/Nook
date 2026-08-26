import { useQuery } from "@tanstack/react-query";
import { listProducts } from "@/lib/server/inventory";
import { ProductCard } from "@/components/product-card";

export function Recommend({
  excludeProductIds,
  title = "Also in the store",
}: {
  excludeProductIds: string[];
  title?: string;
}) {
  const products = useQuery({
    queryKey: ["products", "all"],
    queryFn: () => listProducts({ data: {} }),
  });
  const exclude = new Set(excludeProductIds);
  const picks = (products.data ?? []).filter((p) => !exclude.has(p.id) && p.stock > 0).slice(0, 3);
  if (picks.length === 0) return null;
  return (
    <section className="space-y-3">
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      <ul className="grid gap-2">
        {picks.map((p) => (
          <li key={p.id}>
            <ProductCard product={p} />
          </li>
        ))}
      </ul>
    </section>
  );
}
