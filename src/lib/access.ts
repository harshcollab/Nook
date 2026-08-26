export const FLOOR_MODULES = [
  { id: "floor", label: "Floor desk" },
  { id: "scan", label: "Scan / assign" },
  { id: "tags", label: "Tag management" },
  { id: "catalog", label: "Catalog" },
  { id: "bills", label: "Bills" },
  { id: "users", label: "User master" },
] as const;

export type FloorModule = (typeof FLOOR_MODULES)[number]["id"];

const ALL: FloorModule[] = FLOOR_MODULES.map((m) => m.id);

function isModule(value: string): value is FloorModule {
  return ALL.includes(value as FloorModule);
}

export function defaultPermissions(role: string): FloorModule[] {
  return role === "admin" ? [...ALL] : (["catalog", "bills"] as FloorModule[]);
}

export function parsePermissions(raw: string | null | undefined, role: string): FloorModule[] {
  const parts = (raw ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(isModule);
  return parts.length ? parts : defaultPermissions(role);
}

export function serializePermissions(modules: FloorModule[]): string {
  return ALL.filter((id) => modules.includes(id)).join(",");
}

export function pathModule(pathname: string): FloorModule | null {
  if (pathname === "/admin/login") return null;
  if (pathname === "/admin" || pathname === "/admin/") return "floor";
  if (pathname.startsWith("/admin/scan") || pathname.startsWith("/admin/assign")) return "scan";
  if (pathname.startsWith("/admin/tags")) return "tags";
  if (pathname.startsWith("/admin/products")) return "catalog";
  if (pathname.startsWith("/admin/sales")) return "bills";
  if (pathname.startsWith("/admin/users")) return "users";
  if (pathname.startsWith("/admin")) return "floor";
  return null;
}

export function firstHome(modules: FloorModule[]): "/admin" | "/admin/products" | "/admin/sales" | "/admin/scan" | "/admin/tags" | "/admin/users" {
  if (modules.includes("floor")) return "/admin";
  if (modules.includes("catalog")) return "/admin/products";
  if (modules.includes("bills")) return "/admin/sales";
  if (modules.includes("scan")) return "/admin/scan";
  if (modules.includes("tags")) return "/admin/tags";
  if (modules.includes("users")) return "/admin/users";
  return "/admin/products";
}
