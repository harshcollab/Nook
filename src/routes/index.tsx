import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Lock, ScanLine, ShoppingBag } from "lucide-react";
import { listProducts } from "@/lib/server/inventory";
import { useCart } from "@/lib/cart";
import { firstHome } from "@/lib/access";
import { useStaff } from "@/hooks/use-staff";
import { ProductCard } from "@/components/product-card";

export const Route = createFileRoute("/")({
  component: Home,
  loader: async () => listProducts({ data: {} }),
});

function Home() {
  const count = useCart((s) => s.items.length);
  const staff = useStaff();
  const initial = Route.useLoaderData();
  const products = useQuery({
    queryKey: ["products", "all"],
    queryFn: () => listProducts({ data: {} }),
    initialData: initial,
  });

  return (
    <main className="relative min-h-dvh overflow-hidden bg-bg px-5 pb-16 pt-4">
      <div className="flex items-center justify-end gap-3">
        <Link
          to="/shop/cart"
          className="text-[0.65rem] font-medium uppercase tracking-[0.18em] text-muted hover:text-ink"
        >
          Cart
          {count > 0 && <span className="ml-1 tabular-nums text-ink">{count}</span>}
        </Link>
        {staff.authed ? (
          <Link
            to={firstHome(staff.permissions)}
            className="h-9 rounded-md px-3 text-[0.65rem] font-medium uppercase tracking-[0.14em] text-muted hover:bg-paper hover:text-ink"
          >
            Floor
          </Link>
        ) : (
          <Link
            to="/admin/login"
            aria-label="Floor sign in"
            className="grid size-9 place-items-center rounded-md text-subtle/35 hover:bg-paper hover:text-ink"
          >
            <Lock className="size-4" />
          </Link>
        )}
      </div>

      <div className="mx-auto max-w-md">
        <header className="peg-enter mt-8">
          <h1 className="font-display text-6xl font-semibold leading-[0.9] tracking-[-0.04em]">Nook</h1>
        </header>

        <div className="peg-enter-2 mt-8 grid grid-cols-2 gap-3">
          <Link
            to="/shop"
            className="flex min-h-24 flex-col justify-between rounded-[24px] bg-accent px-5 py-4 text-accent-fg shadow-[var(--shadow-float)] transition-transform duration-150 active:scale-[0.98]"
          >
            <ScanLine className="size-5 opacity-80" />
            <p className="font-display text-xl font-semibold">Scan</p>
          </Link>
          <Link
            to="/shop/catalog"
            className="flex min-h-24 flex-col justify-between rounded-[24px] bg-surface px-5 py-4 shadow-[var(--shadow-card)] transition-transform duration-150 active:scale-[0.98]"
          >
            <ShoppingBag className="size-5 text-ink/70" />
            <p className="font-display text-xl font-semibold">Catalog</p>
          </Link>
        </div>

        <section className="peg-enter-3 mt-10 space-y-3">
          <h2 className="font-display text-xl font-semibold">In the store</h2>
          {products.isLoading && (
            <div className="grid gap-2">
              <div className="peg-shimmer h-28 rounded-2xl" />
              <div className="peg-shimmer h-28 rounded-2xl" />
            </div>
          )}
          <ul className="grid gap-2">
            {products.data?.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
