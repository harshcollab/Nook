import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { lookupTag } from "@/lib/server/inventory";
import { ProductView } from "@/components/product-view";
import { Recommend } from "@/components/recommend";
import { useStaff } from "@/hooks/use-staff";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/app-shell";

export const Route = createFileRoute("/p/$tagId")({
  component: TagPage,
});

function TagPage() {
  const { tagId } = Route.useParams();
  const id = tagId.toUpperCase();
  const staff = useStaff();
  const { data, isLoading, error } = useQuery({
    queryKey: ["tag", id],
    queryFn: () => lookupTag({ data: { id } }),
  });

  const inner = isLoading ? (
    <div className="mx-auto max-w-md space-y-4">
      <div className="peg-shimmer mx-auto h-56 w-56 rounded-[28px]" />
      <div className="peg-shimmer mx-auto h-8 w-48 rounded-md" />
    </div>
  ) : error || !data ? (
    <div className="mx-auto max-w-md space-y-3 text-center">
      <h1 className="font-display text-3xl">Unknown tag</h1>
      <p className="text-sm text-muted">{id} is not in this store.</p>
      <Button asChild variant="secondary">
        <Link to="/">Home</Link>
      </Button>
    </div>
  ) : (
    <div className="space-y-10">
      <ProductView tag={data} staff={staff.isAdmin} />
      {data.product_id && <Recommend excludeProductIds={[data.product_id]} />}
    </div>
  );

  if (!staff.ready) return <div className="min-h-dvh bg-bg" />;
  return <AppShell role="shop">{inner}</AppShell>;
}
