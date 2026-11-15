import { createFileRoute } from "@tanstack/react-router";
import { AdminInvitesPanel } from "@/components/admin-invites-panel";

export const Route = createFileRoute("/admin/invites")({
  component: AdminInvitesPanel,
});
