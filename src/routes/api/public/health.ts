import { createFileRoute } from "@tanstack/react-router";
import { requiredServerEnv } from "@/lib/env";
import { applySecurityHeaders } from "@/lib/security-headers";

export const Route = createFileRoute("/api/public/health")({
  server: {
    handlers: {
      GET: async () => {
        const required = requiredServerEnv();
        const body = {
          ok: required.ok,
          service: "defentra",
          time: new Date().toISOString(),
          stripe: Boolean(process.env.STRIPE_SANDBOX_API_KEY || process.env.STRIPE_LIVE_API_KEY),
          ai_summary: Boolean(
            process.env.LOVABLE_API_KEY?.trim() ||
              process.env.OPENAI_API_KEY?.trim() ||
              process.env.GROQ_API_KEY?.trim(),
          ),
          support_chat: true,
          missing: required.ok ? [] : required.missing,
        };
        const res = Response.json(body, { status: required.ok ? 200 : 503 });
        applySecurityHeaders(res.headers, { https: true });
        return res;
      },
    },
  },
});
