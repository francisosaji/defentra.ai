import { createFileRoute } from "@tanstack/react-router";
import { AuthProvider, useAuth } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { useIsAdmin } from "@/lib/use-admin";
import { CyberPage, CyberCard } from "@/components/cyber-page";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UsersPage } from "@/routes/admin.users";
import { AdminInvitesPanel } from "@/components/admin-invites-panel";
import { Shield, UserCog, Mail } from "lucide-react";

export const Route = createFileRoute("/app/admin")({
  head: () => ({ meta: [{ title: "Admin — Defentra" }] }),
  component: () => <AuthProvider><AppShell><AdminGate /></AppShell></AuthProvider>,
});

function AdminGate() {
  const { user } = useAuth();
  const { isAdmin, loading } = useIsAdmin(user);
  if (loading) return <CyberPage title="Admin" subtitle="Checking access…"><div /></CyberPage>;
  if (!isAdmin) {
    return (
      <CyberPage title="Admin" subtitle="Access denied">
        <CyberCard>
          <div className="p-8 text-center font-mono text-muted-foreground">
            <Shield className="mx-auto mb-3 h-10 w-10 text-destructive" />
            You don't have admin privileges. Contact a Defentra admin if you need access.
          </div>
        </CyberCard>
      </CyberPage>
    );
  }
  return <AdminConsole />;
}

function AdminConsole() {
  return (
    <CyberPage title="Admin console" subtitle="Manage users, credits & access">
      <Tabs defaultValue="users" className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="users"><UserCog className="mr-1.5 h-4 w-4" /> Users</TabsTrigger>
          <TabsTrigger value="invites"><Mail className="mr-1.5 h-4 w-4" /> Admin invites</TabsTrigger>
        </TabsList>
        <TabsContent value="users"><UsersPage /></TabsContent>
        <TabsContent value="invites"><AdminInvitesPanel /></TabsContent>
      </Tabs>
    </CyberPage>
  );
}
