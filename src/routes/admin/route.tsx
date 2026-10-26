import { Outlet, createFileRoute } from "@tanstack/react-router";
import { ensureAdmin } from "@/lib/admin/auth";

export const Route = createFileRoute("/admin")({
  beforeLoad: async ({ location }) => {
    if (location.pathname === "/admin/acesso") return;
    await ensureAdmin();
  },
  component: () => <Outlet />,
});
