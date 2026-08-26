import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { listProducts, pickStockTag } from "@/lib/server/inventory";
import { useCart } from "@/lib/cart";
import { CatalogProductView } from "@/components/product-view";
import { Recommend } from "@/components/recommend";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/shop/item/$productId")({
  component: CatalogItem,
});

function CatalogItem() {
  const { productId } = Route.useParams();
  const add = useCart((s) => s.add);
  const items = useCart((s) => s.items);
  const exclude = items.map((i) => i.tagId);
  const qc = useQueryClient();

  const productsQuery = useQuery({
    queryKey: ["products", "all"],
    queryFn: () => listProducts({ data: {} }),
  });
  const data = productsQuery.data?.find((p) => p.id === productId) ?? null;

  const claim = useMutation({
    mutationFn: () => pickStockTag({ data: { productId, excludeTagIds: exclude } }),
    onSuccess: (tag) => {
      if (!tag.product_id || tag.price_cents == null) return;
      const result = add({
        tagId: tag.id,
        productId: tag.product_id,
        name: tag.product_name ?? data?.name ?? "Item",
        brand: tag.brand ?? data?.brand ?? "",
        size_label: tag.size_label ?? data?.size_label ?? "",
        category: tag.category_name ?? data?.category_name ?? "",
        price_cents: tag.price_cents,
        material: tag.material ?? "",
        color_label: tag.color_label ?? "",
        image_url: tag.image_url ?? data?.image_url ?? "",
      });
      if (!result.ok) toast.error(result.reason);
      else toast.success("Added to cart");
      void qc.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (productsQuery.isPending) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <div className="peg-shimmer mx-auto h-56 w-56 rounded-[28px]" />
        <div className="peg-shimmer mx-auto h-8 w-48 rounded-md" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-md space-y-3 text-center">
        <h1 className="font-display text-3xl">Not in the catalog</h1>
        <Button asChild variant="secondary">
          <Link to="/shop/catalog">Back to catalog</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md space-y-10">
      <CatalogProductView product={data} onAdd={() => claim.mutate()} busy={claim.isPending} />
      <Recommend excludeProductIds={[data.id]} />
    </div>
  );
}
