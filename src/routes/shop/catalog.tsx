import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { listProducts } from "@/lib/server/inventory";
import { brandFolders, filterCatalog, nameFolders, sizeFolders, uniqueNames } from "@/lib/browse";
import { ProductCard } from "@/components/product-card";
import { NestBack, NestFolders, NestTrail } from "@/components/nest-folder";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/shop/catalog")({
  component: ShopCatalog,
  loader: async () => listProducts({ data: {} }),
});

function ShopCatalog() {
  const [q, setQ] = useState("");
  const [name, setName] = useState("");
  const [size, setSize] = useState("");
  const [brand, setBrand] = useState("");
  const initial = Route.useLoaderData();

  const products = useQuery({
    queryKey: ["products", "all"],
    queryFn: () => listProducts({ data: {} }),
    initialData: initial,
  });

  const all = products.data ?? [];
  const browsing = q.trim().length > 0;
  const searched = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return all;
    return all.filter((p) => `${p.name} ${p.brand} ${p.size_label} ${p.category_name}`.toLowerCase().includes(needle));
  }, [all, q]);

  const names = uniqueNames(searched);
  const activeName = names.includes(name) ? name : "";
  const activeSize = activeName && sizeFolders(searched, activeName).some((f) => f.key === size) ? size : "";
  const activeBrand =
    activeName && activeSize && brandFolders(searched, activeName, activeSize).some((f) => f.key === brand) ? brand : "";

  const leaf = Boolean(activeName && activeSize && activeBrand);
  const visible = leaf
    ? filterCatalog(searched, activeName, activeSize, activeBrand)
    : browsing
      ? searched
      : [];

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

  return (
    <div className="space-y-5">
      <header>
        <p className="text-[0.7rem] uppercase tracking-[0.18em] text-muted">Store</p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Catalog</h1>
        <p className="mt-2 text-sm text-muted">Pick a product, then size, then brand.</p>
      </header>

      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the shelf" aria-label="Search products" />

      {!browsing ? (
        <NestTrail
          crumbs={[
            { label: "Catalog", onClick: () => resetTo("root") },
            ...(activeName ? [{ label: activeName, onClick: () => resetTo("name") }] : []),
            ...(activeSize ? [{ label: activeSize, onClick: () => resetTo("size") }] : []),
            ...(activeBrand ? [{ label: activeBrand }] : []),
          ]}
        />
      ) : null}

      {products.isLoading && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="peg-shimmer h-24 rounded-2xl" />
          <div className="peg-shimmer h-24 rounded-2xl" />
          <div className="peg-shimmer h-24 rounded-2xl" />
        </div>
      )}

      {!browsing && !activeName && (
        <>
          <p className="text-sm text-muted">Start with a product type.</p>
          <NestFolders items={nameFolders(searched)} onPick={(key) => { setName(key); setSize(""); setBrand(""); }} />
        </>
      )}

      {!browsing && activeName && !activeSize && (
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

      {!browsing && activeName && activeSize && !activeBrand && (
        <>
          <NestBack label={activeName} onClick={() => resetTo("name")} />
          <p className="text-sm text-muted">
            Which brand for {activeSize} {activeName.toLowerCase()}?
          </p>
          <NestFolders
            items={brandFolders(searched, activeName, activeSize)}
            onPick={(key) => setBrand(key)}
          />
        </>
      )}

      {visible.length > 0 && (
        <>
          {!browsing && leaf ? <NestBack label={activeSize} onClick={() => resetTo("size")} /> : null}
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} />
              </li>
            ))}
          </ul>
        </>
      )}

      {products.data && browsing && visible.length === 0 && (
        <p className="rounded-2xl bg-paper px-4 py-6 text-sm text-muted">Nothing matches that search.</p>
      )}
    </div>
  );
}
