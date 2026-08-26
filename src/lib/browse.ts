import type { Product } from "@/lib/types";
import type { FolderItem } from "@/components/nest-folder";

export function uniqueNames(products: Product[]): string[] {
  return [...new Set(products.map((p) => p.name).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

export function sizesFor(products: Product[], name: string): string[] {
  return [
    ...new Set(
      products
        .filter((p) => p.name === name)
        .map((p) => p.size_label || p.material)
        .filter(Boolean),
    ),
  ].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

export function brandsFor(products: Product[], name: string, size: string): string[] {
  return [
    ...new Set(
      products
        .filter((p) => p.name === name && (p.size_label || p.material) === size)
        .map((p) => p.brand || "Unbranded"),
    ),
  ].sort((a, b) => a.localeCompare(b));
}

export function pickSku(products: Product[], name: string, size: string, brand: string): Product | undefined {
  const want = brand === "Unbranded" ? "" : brand;
  return products.find((p) => p.name === name && (p.size_label || p.material) === size && (p.brand || "") === want);
}

export function filterCatalog(products: Product[], name?: string, size?: string, brand?: string): Product[] {
  return products.filter((p) => {
    if (name && p.name !== name) return false;
    if (size && (p.size_label || p.material) !== size) return false;
    if (brand) {
      const b = p.brand || "Unbranded";
      if (b !== brand) return false;
    }
    return true;
  });
}

function packHint(count: number, units: number) {
  return `${count} pack${count === 1 ? "" : "s"} · ${units} in store`;
}

export function nameFolders(products: Product[]): FolderItem[] {
  return uniqueNames(products).map((name) => {
    const rows = products.filter((p) => p.name === name);
    const sizes = sizesFor(products, name);
    const units = rows.reduce((n, p) => n + p.stock, 0);
    return {
      key: name,
      title: name,
      hint: `${sizes.length} size${sizes.length === 1 ? "" : "s"} · ${units} in store`,
      image: rows.find((p) => p.image_url)?.image_url,
    };
  });
}

export function sizeFolders(products: Product[], name: string): FolderItem[] {
  return sizesFor(products, name).map((size) => {
    const rows = filterCatalog(products, name, size);
    const brands = brandsFor(products, name, size);
    const units = rows.reduce((n, p) => n + p.stock, 0);
    return {
      key: size,
      title: size,
      hint: `${brands.length} brand${brands.length === 1 ? "" : "s"} · ${units} in store`,
      image: rows.find((p) => p.image_url)?.image_url,
    };
  });
}

export function brandFolders(products: Product[], name: string, size: string): FolderItem[] {
  return brandsFor(products, name, size).map((brand) => {
    const rows = filterCatalog(products, name, size, brand);
    const units = rows.reduce((n, p) => n + p.stock, 0);
    return {
      key: brand,
      title: brand,
      hint: packHint(rows.length, units),
      image: rows.find((p) => p.image_url)?.image_url,
    };
  });
}

export function stockFilter(products: Product[], stock?: "all" | "in" | "low" | "out" | "sold"): Product[] {
  if (!stock || stock === "all") return products;
  if (stock === "in") return products.filter((p) => p.stock > 0);
  if (stock === "low") return products.filter((p) => p.stock > 0 && p.stock <= p.low_stock_at);
  if (stock === "out") return products.filter((p) => p.stock <= 0);
  return products.filter((p) => p.sold > 0);
}
