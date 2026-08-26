import { useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Lock,
  LogOut,
  Package,
  QrCode,
  Receipt,
  ScanLine,
  ShoppingBag,
  Store,
  Tags,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useCart } from "@/lib/cart";
import { useStaff } from "@/hooks/use-staff";
import { firstHome, type FloorModule } from "@/lib/access";
import { cn } from "@/lib/utils";
import { PasswordGate } from "@/components/password-gate";
import { FloorSearch } from "@/components/floor-search";
import type { StaffRole } from "@/lib/types";

const floorNav: Array<{
  to: "/admin" | "/admin/scan" | "/admin/tags" | "/admin/products" | "/admin/sales" | "/admin/users";
  label: string;
  short: string;
  icon: typeof LayoutDashboard;
  module: FloorModule;
}> = [
  { to: "/admin", label: "Floor", short: "Floor", icon: LayoutDashboard, module: "floor" },
  { to: "/admin/scan", label: "Scan", short: "Scan", icon: ScanLine, module: "scan" },
  { to: "/admin/tags", label: "Tag mgmt", short: "Tags", icon: Tags, module: "tags" },
  { to: "/admin/products", label: "Catalog", short: "Stock", icon: Package, module: "catalog" },
  { to: "/admin/sales", label: "Bills", short: "Bills", icon: Receipt, module: "bills" },
  { to: "/admin/users", label: "User master", short: "Users", icon: Users, module: "users" },
];

const shopNav = [
  { to: "/shop", label: "Scan", icon: ScanLine },
  { to: "/shop/catalog", label: "Catalog", icon: Store },
  { to: "/shop/cart", label: "Cart", icon: ShoppingBag },
] as const;

export function AppShell({
  role,
  staffRole,
  username,
  children,
}: {
  role: "staff" | "shop";
  staffRole?: StaffRole | null;
  username?: string;
  children: ReactNode;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const count = useCart((s) => s.items.length);
  const staff = useStaff();
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [gateError, setGateError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const deskNav = floorNav.filter((item) => staff.can(item.module));
  const nav = role === "staff" ? deskNav : shopNav;
  const floorTo = firstHome(staff.permissions);

  async function confirmPassword(password: string, then: () => void) {
    setBusy(true);
    setGateError(null);
    try {
      await staff.login(staff.username, password);
      then();
    } catch (err) {
      setGateError(err instanceof Error ? err.message : "Wrong password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <header className="no-print sticky top-0 z-20 border-b border-line/80 bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full items-center gap-3 px-4 md:px-6">
          {role === "staff" ? (
            <Link to={floorTo} className="flex shrink-0 items-center gap-2">
              <span className="grid size-8 place-items-center rounded-md bg-accent text-accent-fg">
                <QrCode className="size-4" />
              </span>
              <span className="font-display text-lg font-semibold tracking-tight">Nook</span>
            </Link>
          ) : (
            <Link to="/" className="flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-md bg-accent text-accent-fg">
                <QrCode className="size-4" />
              </span>
              <span className="font-display text-lg font-semibold tracking-tight">Nook</span>
            </Link>
          )}
          {role === "staff" ? <FloorSearch /> : <div className="flex-1" />}
          {role === "shop" ? (
            <div className="flex items-center gap-1">
              {staff.authed ? (
                <Link
                  to={floorTo}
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
          ) : (
            <div className="flex shrink-0 items-center gap-1">
              <Link
                to="/"
                className="inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-[0.65rem] font-medium uppercase tracking-[0.14em] text-muted hover:bg-paper hover:text-ink"
              >
                <Store className="size-3.5" />
                Store
              </Link>
              <button
                type="button"
                onClick={() => {
                  setGateError(null);
                  setSwitching(true);
                }}
                className="hidden h-9 rounded-md px-2 text-[0.65rem] font-medium uppercase tracking-[0.14em] text-muted hover:text-ink sm:inline"
              >
                {username}
                {staffRole ? ` · ${staffRole}` : ""}
              </button>
              <button
                type="button"
                onClick={() => {
                  setGateError(null);
                  setLeaving(true);
                }}
                aria-label="Sign out"
                className="grid size-9 place-items-center rounded-md text-muted hover:bg-paper hover:text-ink"
              >
                <LogOut className="size-4" />
              </button>
            </div>
          )}
        </div>
      </header>

      <div className="flex w-full">
        <nav className="no-print hidden w-56 shrink-0 flex-col gap-1 p-4 md:flex lg:w-60">
          {nav.map((item) => {
            const dest = item.to;
            const active =
              dest === "/admin" || dest === "/shop" ? pathname === dest : pathname.startsWith(dest);
            const Icon = item.icon;
            const label = "label" in item ? item.label : dest;
            return (
              <Link
                key={dest}
                // Mixed shop + floor destinations
                to={dest as "/admin"}
                className={cn(
                  "flex h-11 items-center gap-2.5 rounded-md px-3 text-sm font-medium transition-colors",
                  active ? "bg-accent text-accent-fg" : "text-muted hover:bg-paper hover:text-ink",
                )}
              >
                <Icon className="size-4" />
                {label}
                {dest === "/shop/cart" && count > 0 && (
                  <span className="ml-auto tabular-nums text-xs">{count}</span>
                )}
              </Link>
            );
          })}
        </nav>

        <main className="min-w-0 flex-1 px-4 pb-32 pt-5 md:px-8 md:pb-10">{children}</main>
      </div>

      <nav className="no-print fixed inset-x-3 bottom-3 z-20 overflow-hidden rounded-2xl border border-line bg-bg/95 shadow-[var(--shadow-float)] backdrop-blur-md md:hidden">
        <div className="mx-auto grid max-w-lg" style={{ gridTemplateColumns: `repeat(${nav.length}, 1fr)` }}>
          {nav.map((item) => {
            const dest = item.to;
            const active =
              dest === "/admin" || dest === "/shop" ? pathname === dest : pathname.startsWith(dest);
            const Icon = item.icon;
            const caption = "short" in item ? item.short : item.label;
            return (
              <Link
                key={dest}
                to={dest as "/admin"}
                className={cn(
                  "relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[0.65rem] font-medium tracking-wide",
                  active ? "text-ink" : "text-muted",
                )}
              >
                <Icon className="size-5" />
                {caption}
                {dest === "/shop/cart" && count > 0 && (
                  <span className="absolute right-[calc(50%-22px)] top-1.5 grid min-w-4 place-items-center rounded-full bg-accent px-1 text-[0.6rem] text-accent-fg tabular-nums">
                    {count}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </nav>

      {leaving && (
        <PasswordGate
          title="Sign out"
          body="Enter your password to leave the floor."
          confirmLabel="Sign out"
          busy={busy}
          error={gateError}
          onCancel={() => setLeaving(false)}
          onConfirm={(password) =>
            void confirmPassword(password, () => {
              staff.logout();
              setLeaving(false);
              toast.success("Signed out");
              void navigate({ to: "/" });
            })
          }
        />
      )}
      {switching && (
        <PasswordGate
          title="Switch user"
          body="Enter this account’s password, then sign in as someone else."
          confirmLabel="Switch"
          busy={busy}
          error={gateError}
          onCancel={() => setSwitching(false)}
          onConfirm={(password) =>
            void confirmPassword(password, () => {
              staff.logout();
              setSwitching(false);
              void navigate({ to: "/admin/login" });
            })
          }
        />
      )}
    </div>
  );
}
