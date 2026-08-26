import { useEffect } from "react";
import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";
import { firstHome, pathModule } from "@/lib/access";
import { useStaff } from "@/hooks/use-staff";

export const Route = createFileRoute("/admin")({
  component: AdminLayout,
});

function AdminLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isLogin = pathname === "/admin/login";
  const staff = useStaff();
  const navigate = useNavigate();
  const authed = staff.authed && Boolean(staff.username);
  const needed = pathModule(pathname);
  const allowed = !needed || staff.can(needed);

  useEffect(() => {
    if (!staff.ready) return;
    if (!isLogin && !authed) {
      void navigate({ to: "/admin/login" });
      return;
    }
    if (!isLogin && authed && !allowed) {
      void navigate({ to: firstHome(staff.permissions), replace: true });
    }
  }, [staff.ready, authed, allowed, isLogin, pathname, navigate, staff.permissions]);

  if (isLogin) return <Outlet />;
  if (!staff.ready || !authed) {
    return <div className="min-h-dvh bg-bg" />;
  }
  if (!allowed) {
    return <div className="min-h-dvh bg-bg" />;
  }
  return (
    <AppShell role="staff" staffRole={staff.role ?? "staff"} username={staff.username}>
      <Outlet />
    </AppShell>
  );
}
