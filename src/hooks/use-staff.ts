import { useEffect, useState } from "react";
import { firstHome, type FloorModule } from "@/lib/access";
import { sessionPermissions, useStaffStore } from "@/lib/staff";

export function staffHome(role: string | null | undefined, permissions?: FloorModule[]) {
  return firstHome(sessionPermissions((role as "admin" | "staff") ?? "staff", permissions));
}

export function useStaff() {
  const authed = useStaffStore((s) => s.authed && Boolean(s.username));
  const username = useStaffStore((s) => s.username);
  const role = useStaffStore((s) => s.role);
  const title = useStaffStore((s) => s.title);
  const rawPerms = useStaffStore((s) => s.permissions);
  const login = useStaffStore((s) => s.login);
  const logout = useStaffStore((s) => s.logout);
  const [ready, setReady] = useState(false);
  const permissions = sessionPermissions(role, rawPerms);

  useEffect(() => {
    const unsub = useStaffStore.persist.onFinishHydration(() => setReady(true));
    if (useStaffStore.persist.hasHydrated()) setReady(true);
    const t = window.setTimeout(() => setReady(true), 50);
    return () => {
      unsub();
      window.clearTimeout(t);
    };
  }, []);

  return {
    ready,
    authed,
    username,
    role,
    title,
    permissions,
    isAdmin: role === "admin" || permissions.includes("users"),
    can: (mod: FloorModule) => permissions.includes(mod),
    login,
    logout,
  };
}
