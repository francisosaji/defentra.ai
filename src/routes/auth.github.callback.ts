import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { encryptSecret } from "@/lib/vault";
import { PUBLIC_APP_URL } from "@/lib/env";

export const Route = createFileRoute("/auth/github/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const code = url.searchParams.get("code");
        const err = url.searchParams.get("error");
        if (err || !code) {
          return Response.redirect(`${PUBLIC_APP_URL}/app/scan/new?github=denied`, 302);
        }
        const clientId = process.env.GITHUB_OAUTH_CLIENT_ID;
        const secret = process.env.GITHUB_OAUTH_CLIENT_SECRET;
        if (!clientId || !secret) {
          return new Response("GitHub OAuth is not configured.", { status: 501 });
        }
        const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
          method: "POST",
          headers: { Accept: "application/json", "Content-Type": "application/json" },
          body: JSON.stringify({
            client_id: clientId,
            client_secret: secret,
            code,
          }),
        });
        const tokenJson = (await tokenRes.json()) as { access_token?: string; scope?: string };
        if (!tokenJson.access_token) {
          return Response.redirect(`${PUBLIC_APP_URL}/app/scan/new?github=failed`, 302);
        }
        const me = await fetch("https://api.github.com/user", {
          headers: { Authorization: `Bearer ${tokenJson.access_token}`, "User-Agent": "Defentra" },
        });
        const profile = (await me.json()) as { login?: string };
        const cookie = request.headers.get("cookie") || "";
        const access = /sb-access-token=([^;]+)/.exec(cookie)?.[1];
        const authHeader = request.headers.get("authorization");
        // Prefer Authorization; fall back to redirecting the user to finish connect while logged in.
        const userClient = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        let userId: string | null = null;
        if (authHeader?.startsWith("Bearer ")) {
          const { data } = await userClient.auth.getUser(authHeader.slice(7));
          userId = data.user?.id ?? null;
        }
        if (!userId && access) {
          const { data } = await userClient.auth.getUser(decodeURIComponent(access));
          userId = data.user?.id ?? null;
        }
        if (!userId) {
          return Response.redirect(`${PUBLIC_APP_URL}/login?next=/app/scan/new`, 302);
        }
        const enc = encryptSecret(tokenJson.access_token);
        const admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        await admin.from("github_connections").upsert({
          user_id: userId,
          token_ciphertext: enc.ciphertext,
          token_nonce: enc.nonce,
          github_login: profile.login ?? null,
          updated_at: new Date().toISOString(),
        } as never, { onConflict: "user_id" });
        return Response.redirect(`${PUBLIC_APP_URL}/app/scan/new?github=connected`, 302);
      },
    },
  },
});
