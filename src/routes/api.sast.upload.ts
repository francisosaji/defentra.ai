import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pentestEnvOverlay } from "@/lib/pentest-config";

function admin() {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export const Route = createFileRoute("/api/sast/upload")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = request.headers.get("authorization") || "";
        const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
        if (!token) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
        const userClient = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
          global: { headers: { Authorization: `Bearer ${token}` } },
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data: userData, error: userErr } = await userClient.auth.getUser(token);
        if (userErr || !userData.user) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });

        const form = await request.formData();
        const file = form.get("file");
        if (!(file instanceof File)) return Response.json({ ok: false, error: "file required" }, { status: 400 });
        const maxMb = pentestEnvOverlay().zipMaxMb;
        if (file.size > maxMb * 1024 * 1024) {
          return Response.json({ ok: false, error: `ZIP exceeds ${maxMb} MB cap.` }, { status: 400 });
        }
        const name = file.name.toLowerCase();
        if (!name.endsWith(".zip")) return Response.json({ ok: false, error: "Only .zip uploads are accepted." }, { status: 400 });

        const root = process.env.SAST_WORKSPACE_DIR || path.join(os.tmpdir(), "defentra-sast");
        const id = randomUUID();
        const dir = path.join(root, "inbox", userData.user.id);
        await fs.mkdir(dir, { recursive: true });
        const diskPath = path.join(dir, `${id}.zip`);
        const buf = Buffer.from(await file.arrayBuffer());
        await fs.writeFile(diskPath, buf);

        const db = admin();
        const { data, error } = await db
          .from("sast_workspaces")
          .insert({
            id,
            user_id: userData.user.id,
            disk_path: diskPath,
            source_kind: "zip",
            delete_after: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          } as never)
          .select("id")
          .single();
        if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
        return Response.json({ ok: true, inbox_id: data.id });
      },
    },
  },
});
