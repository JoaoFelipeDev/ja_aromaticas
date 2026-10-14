import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/modelo3")({
  beforeLoad: () => {
    throw redirect({ to: "/" });
  },
});
