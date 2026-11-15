import { createFileRoute } from "@tanstack/react-router";
import { PUBLIC_APP_URL } from "@/lib/env";

export const Route = createFileRoute("/auth/github/start")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const clientId = process.env.GITHUB_OAUTH_CLIENT_ID;
        if (!clientId) {
          return new Response("GitHub OAuth is not configured (GITHUB_OAUTH_CLIENT_ID).", { status: 501 });
        }
        const url = new URL(request.url);
        const state = url.searchParams.get("state") || crypto.randomUUID();
        const callback = `${PUBLIC_APP_URL}/auth/github/callback`;
        const gh = new URL("https://github.com/login/oauth/authorize");
        gh.searchParams.set("client_id", clientId);
        gh.searchParams.set("redirect_uri", callback);
        // Default is read-only user identity; set GITHUB_OAUTH_SCOPE=repo only if private clone is required.
        gh.searchParams.set("scope", process.env.GITHUB_OAUTH_SCOPE || "read:user");
        gh.searchParams.set("state", state);
        return Response.redirect(gh.toString(), 302);
      },
    },
  },
});
