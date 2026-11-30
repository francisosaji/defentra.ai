import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { SIGNUP_GRANT_CREDITS } from "@/lib/credits";
import { platformOwnerFor } from "@/lib/platform";

/** If a signed-in user has no credit row (trigger missing), seed the signup grant. Never overwrites an existing balance. */
export const ensureSignupCredits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const userId = context.userId;
    const { data: row, error } = await supabaseAdmin
      .from("user_credits")
      .select("balance")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) return { ok: false as const, error: error.message };
    if (row) return { ok: true as const, granted: false, balance: row.balance };

    const { error: insErr } = await supabaseAdmin.from("user_credits").insert({
      user_id: userId,
      balance: SIGNUP_GRANT_CREDITS,
    });
    if (insErr) {
      const { data: again } = await supabaseAdmin
        .from("user_credits")
        .select("balance")
        .eq("user_id", userId)
        .maybeSingle();
      if (again) return { ok: true as const, granted: false, balance: again.balance };
      return { ok: false as const, error: insErr.message };
    }
    return { ok: true as const, granted: true, balance: SIGNUP_GRANT_CREDITS };
  });

/** Super-admin seed: admin role + floor credits. Idempotent. */
export const ensurePlatformOwner = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: authUser, error: authErr } = await supabaseAdmin.auth.admin.getUserById(context.userId);
    if (authErr || !authUser.user?.email) return { ok: false as const };
    const owner = platformOwnerFor(authUser.user.email);
    if (!owner) return { ok: true as const, owner: false as const };

    await supabaseAdmin.from("user_roles").insert({ user_id: context.userId, role: "admin" });

    const { data: row } = await supabaseAdmin
      .from("user_credits")
      .select("balance")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!row) {
      await supabaseAdmin.from("user_credits").insert({ user_id: context.userId, balance: owner.credits });
      return { ok: true as const, owner: true as const, balance: owner.credits };
    }
    const delta = owner.credits - (row.balance ?? 0);
    if (delta > 0) {
      const { error: txErr } = await supabaseAdmin.from("credit_transactions").insert({
        user_id: context.userId,
        delta,
        reason: "grant",
        notes: "Platform owner seed",
      });
      if (txErr) return { ok: false as const, error: txErr.message };
    }
    const { data: after } = await supabaseAdmin
      .from("user_credits")
      .select("balance")
      .eq("user_id", context.userId)
      .maybeSingle();
    return { ok: true as const, owner: true as const, balance: after?.balance ?? owner.credits };
  });
