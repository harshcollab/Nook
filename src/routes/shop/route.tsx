import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";

export const Route = createFileRoute("/shop")({
  component: () => (
    <AppShell role="shop">
      <Outlet />
    </AppShell>
  ),
});
