import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { isBlockedAdminEmail, isPlatformOwnerEmail } from "@/lib/platform";
import { PUBLIC_APP_URL } from "@/lib/env";

async function findAuthUserByEmail(email: string) {
  const needle = email.toLowerCase();
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(error.message);
    const found = data.users.find((u) => (u.email ?? "").toLowerCase() === needle);
    if (found) return found;
    if (data.users.length < 200) return null;
  }
  return null;
}

async function grantAdminRole(userId: string) {
  const { data: auth } = await supabaseAdmin.auth.admin.getUserById(userId);
  if (isBlockedAdminEmail(auth.user?.email)) {
    throw new Error("This account cannot be granted admin access.");
  }
  const { error } = await supabaseAdmin.from("user_roles").insert({ user_id: userId, role: "admin" });
  if (error && error.code !== "23505" && !String(error.message).toLowerCase().includes("duplicate")) {
    throw new Error(error.message);
  }
}

async function assertAdmin(supabase: any, userId: string) {
  const { data: auth } = await supabaseAdmin.auth.admin.getUserById(userId);
  if (isPlatformOwnerEmail(auth.user?.email)) {
    await supabaseAdmin.from("user_roles").insert({ user_id: userId, role: "admin" });
    return;
  }
  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  if (error || !data) throw new Error("Forbidden: admin access required");
}

export const listAdminUsers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { search?: string }) => ({ search: (i?.search ?? "").trim().slice(0, 200) }))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);

    const authUsers: Array<{
      id: string;
      email?: string;
      created_at: string;
      last_sign_in_at?: string | null;
      email_confirmed_at?: string | null;
    }> = [];
    for (let page = 1; page <= 20; page++) {
      const { data: authList, error: authErr } = await supabaseAdmin.auth.admin.listUsers({
        page,
        perPage: 200,
      });
      if (authErr) throw new Error(authErr.message);
      authUsers.push(...authList.users);
      if (authList.users.length < 200) break;
    }

    const ids = authUsers.map((u) => u.id);
    if (ids.length === 0) return { users: [], staff: [] };

    // Load roles/profiles without `.in(ids)` so other admins are never dropped
    // when the user list is large (PostgREST URL limits).
    const [{ data: profiles, error: profileErr }, { data: credits, error: creditErr }, { data: roles, error: roleErr }] =
      await Promise.all([
        supabaseAdmin.from("profiles").select("id, display_name, full_name, company"),
        supabaseAdmin.from("user_credits").select("user_id, balance"),
        supabaseAdmin.from("user_roles").select("user_id, role"),
      ]);
    if (profileErr) throw new Error(profileErr.message);
    if (creditErr) throw new Error(creditErr.message);
    if (roleErr) throw new Error(roleErr.message);

    const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));
    const creditMap = new Map((credits ?? []).map((c) => [c.user_id, c.balance]));
    const roleMap = new Map<string, string[]>();
    (roles ?? []).forEach((r) => {
      const arr = roleMap.get(r.user_id) ?? [];
      arr.push(r.role);
      roleMap.set(r.user_id, arr);
    });

    let users = authUsers.map((u) => {
      const rolesForUser = roleMap.get(u.id) ?? ["user"];
      const is_super_admin = isPlatformOwnerEmail(u.email);
      return {
        id: u.id,
        email: u.email ?? "",
        created_at: u.created_at,
        last_sign_in_at: u.last_sign_in_at,
        email_confirmed_at: u.email_confirmed_at ?? null,
        banned_until: (u as any).banned_until ?? null,
        display_name: profileMap.get(u.id)?.display_name ?? null,
        full_name: profileMap.get(u.id)?.full_name ?? null,
        company: profileMap.get(u.id)?.company ?? null,
        balance: creditMap.get(u.id) ?? 0,
        roles: is_super_admin && !rolesForUser.includes("admin") ? [...rolesForUser, "admin"] : rolesForUser,
        is_admin: is_super_admin || rolesForUser.includes("admin"),
        is_super_admin,
      };
    });

    users.sort((a, b) => {
      const rank = (u: (typeof users)[number]) => (u.is_super_admin ? 0 : u.is_admin ? 1 : 2);
      const byRole = rank(a) - rank(b);
      if (byRole !== 0) return byRole;
      return a.created_at < b.created_at ? 1 : -1;
    });
    const staff = users.filter((u) => u.is_admin);
    if (data.search) {
      const q = data.search.toLowerCase();
      users = users.filter(
        (u) =>
          u.email.toLowerCase().includes(q) ||
          (u.display_name ?? "").toLowerCase().includes(q) ||
          (u.full_name ?? "").toLowerCase().includes(q),
      );
    }
    return { users, staff };
  });

export const adminUpdateProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      user_id: z.string().uuid(),
      display_name: z.string().trim().max(150).optional().nullable(),
      full_name: z.string().trim().max(200).optional().nullable(),
      company: z.string().trim().max(200).optional().nullable(),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await supabaseAdmin
      .from("profiles")
      .update({
        display_name: data.display_name ?? null,
        full_name: data.full_name ?? null,
        company: data.company ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.user_id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const adminAdjustCredits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      user_id: z.string().uuid(),
      delta: z.number().int().min(-1_000_000).max(1_000_000),
      reason: z.string().trim().max(300).default("Admin adjustment"),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    return adjustCreditsAsAdmin(data.user_id, data.delta, data.reason);
  });

export const adminSetCredits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      user_id: z.string().uuid(),
      target_balance: z.number().int().min(0).max(1000000),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data: row } = await supabaseAdmin
      .from("user_credits")
      .select("balance")
      .eq("user_id", data.user_id)
      .maybeSingle();
    const current = row?.balance ?? 0;
    const delta = data.target_balance - current;
    if (delta === 0) return { ok: true as const, balance: current };
    return adjustCreditsAsAdmin(data.user_id, delta, `Set balance to ${data.target_balance}`);
  });

async function adjustCreditsAsAdmin(userId: string, delta: number, reason: string) {
  // Insert a credit_transactions row; the apply_credit_transaction trigger
  // updates user_credits.balance atomically. We bypass the admin_adjust_credits
  // RPC because it asserts has_role(auth.uid(),'admin'), which is NULL under
  // service-role context — the caller has already been verified by assertAdmin.
  const { error: txErr } = await supabaseAdmin.from("credit_transactions").insert({
    user_id: userId,
    delta,
    reason: delta >= 0 ? "grant" : "adjustment",
    notes: reason,
  });
  if (txErr) throw new Error(txErr.message);
  const { data: row, error: balErr } = await supabaseAdmin
    .from("user_credits")
    .select("balance")
    .eq("user_id", userId)
    .maybeSingle();
  if (balErr) throw new Error(balErr.message);
  return { ok: true as const, balance: row?.balance ?? 0 };
}


export const adminGrantPaidCredits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      user_id: z.string().uuid(),
      credits: z.number().int().min(1).max(1_000_000),
      payment_reference: z.string().trim().min(3).max(200),
      payment_provider: z.enum(["manual", "stripe", "paypal", "venmo"]).default("manual"),
      amount_cents: z.number().int().min(0).max(100_000_000).optional(),
      notes: z.string().trim().max(500).optional(),
      confirmed_paid: z.literal(true),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const note = [
      `Payment confirmed by admin ${context.userId}`,
      `ref ${data.payment_reference}`,
      data.notes || null,
    ].filter(Boolean).join(" — ");
    const { error: txErr } = await supabaseAdmin.from("credit_transactions").insert({
      user_id: data.user_id,
      delta: data.credits,
      reason: "purchase",
      payment_provider: data.payment_provider,
      payment_reference: data.payment_reference,
      payment_status: "succeeded",
      amount_cents: data.amount_cents ?? null,
      notes: note,
    });
    if (txErr) throw new Error(txErr.message);
    const { data: row, error: balErr } = await supabaseAdmin
      .from("user_credits")
      .select("balance")
      .eq("user_id", data.user_id)
      .maybeSingle();
    if (balErr) throw new Error(balErr.message);
    return { ok: true as const, balance: row?.balance ?? 0 };
  });

export const adminUpdateEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      user_id: z.string().uuid(),
      email: z.string().trim().email().max(255),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data: target } = await supabaseAdmin.auth.admin.getUserById(data.user_id);
    if (isPlatformOwnerEmail(target.user?.email) && data.email.toLowerCase() !== (target.user?.email ?? "").toLowerCase()) {
      throw new Error("The platform owner email cannot be changed.");
    }
    const email = data.email.toLowerCase();
    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.user_id, {
      email,
      email_confirm: true,
    });
    if (error) throw new Error(error.message);
    return { ok: true as const, email };
  });

export const adminSetPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      user_id: z.string().uuid(),
      password: z.string().min(8).max(72),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.user_id, {
      password: data.password,
    });
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const adminSendPasswordReset = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ user_id: z.string().uuid() }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data: user, error: getErr } = await supabaseAdmin.auth.admin.getUserById(data.user_id);
    if (getErr || !user.user?.email) throw new Error(getErr?.message ?? "User has no email");
    const { data: link, error } = await supabaseAdmin.auth.admin.generateLink({
      type: "recovery",
      email: user.user.email,
    });
    if (error) throw new Error(error.message);
    return {
      ok: true as const,
      email: user.user.email,
      action_link: link.properties?.action_link ?? null,
    };
  });

export const adminToggleAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ user_id: z.string().uuid(), make_admin: z.boolean() }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data: target } = await supabaseAdmin.auth.admin.getUserById(data.user_id);
    if (isPlatformOwnerEmail(target.user?.email) && !data.make_admin) {
      throw new Error("The platform owner cannot be demoted.");
    }
    if (data.make_admin && isBlockedAdminEmail(target.user?.email)) {
      throw new Error("This account cannot be granted admin access.");
    }
    if (!data.make_admin && data.user_id === context.userId) {
      throw new Error("You cannot remove your own admin role.");
    }
    if (data.make_admin) {
      await supabaseAdmin.from("user_roles").insert({ user_id: data.user_id, role: "admin" });
    } else {
      await supabaseAdmin.from("user_roles").delete().eq("user_id", data.user_id).eq("role", "admin");
    }
    return { ok: true as const };
  });

export const adminSetUserBan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      user_id: z.string().uuid(),
      // "none" = unban, "permanent" = effectively forever, or hours like "24h"
      action: z.enum(["suspend", "unsuspend"]),
      duration_hours: z.number().int().min(1).max(876000).optional(),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data: target } = await supabaseAdmin.auth.admin.getUserById(data.user_id);
    if (isPlatformOwnerEmail(target.user?.email)) {
      throw new Error("The platform owner cannot be suspended.");
    }
    if (data.user_id === context.userId) {
      throw new Error("You cannot suspend your own account.");
    }
    const ban_duration =
      data.action === "unsuspend"
        ? "none"
        : `${data.duration_hours ?? 876000}h`; // default ~100 years = permanent
    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.user_id, {
      ban_duration,
    } as any);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });


export const listAdminInvites = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data, error } = await supabaseAdmin
      .from("admin_invites")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return { invites: data ?? [] };
  });

export const createAdminInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ email: z.string().trim().email().max(255) }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const email = data.email.toLowerCase();
    if (isPlatformOwnerEmail(email)) {
      throw new Error("That address is already the platform owner.");
    }
    if (isBlockedAdminEmail(email)) {
      throw new Error("This account cannot be granted admin access.");
    }

    const existing = await findAuthUserByEmail(email);
    if (existing) {
      await grantAdminRole(existing.id);
      return { ok: true as const, granted: true, emailed: false, action_link: null as string | null };
    }

    const { data: pending } = await supabaseAdmin
      .from("admin_invites")
      .select("id")
      .eq("status", "pending")
      .ilike("email", email)
      .maybeSingle();
    if (!pending) {
      const { error: invErr } = await supabaseAdmin
        .from("admin_invites")
        .insert({ email, invited_by: context.userId });
      if (invErr) throw new Error(invErr.message);
    }

    const redirectTo = `${PUBLIC_APP_URL}/login`;
    const invited = await supabaseAdmin.auth.admin.inviteUserByEmail(email, { redirectTo });
    if (!invited.error && invited.data.user) {
      await grantAdminRole(invited.data.user.id);
      await supabaseAdmin
        .from("admin_invites")
        .update({ status: "accepted", accepted_at: new Date().toISOString(), accepted_user_id: invited.data.user.id })
        .eq("email", email)
        .eq("status", "pending");
      return { ok: true as const, granted: false, emailed: true, action_link: null as string | null };
    }

    const { data: link, error: linkErr } = await supabaseAdmin.auth.admin.generateLink({
      type: "invite",
      email,
      options: { redirectTo },
    });
    if (linkErr && invited.error) {
      throw new Error(invited.error.message || linkErr.message);
    }
    const action_link = link?.properties?.action_link ?? null;
    if (link?.user?.id) {
      await grantAdminRole(link.user.id);
    }
    return {
      ok: true as const,
      granted: false,
      emailed: !invited.error,
      action_link,
    };
  });

export const revokeAdminInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    await supabaseAdmin
      .from("admin_invites")
      .update({ status: "revoked" })
      .eq("id", data.id)
      .eq("status", "pending");
    return { ok: true as const };
  });

export const listUserTransactions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ user_id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data: rows, error } = await supabaseAdmin
      .from("credit_transactions")
      .select("*")
      .eq("user_id", data.user_id)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return { transactions: rows ?? [] };
  });

export const checkIsAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: auth } = await supabaseAdmin.auth.admin.getUserById(context.userId);
    if (isPlatformOwnerEmail(auth.user?.email)) return { isAdmin: true };
    const { data } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .eq("role", "admin")
      .maybeSingle();
    return { isAdmin: !!data };
  });

// ============ Credit packages ============

export const listCreditPackages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data, error } = await supabaseAdmin
      .from("credit_packages")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return { packages: data ?? [] };
  });

const packageSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).optional().nullable(),
  credits: z.number().int().min(1).max(10_000_000),
  price_cents: z.number().int().min(0).max(100_000_000),
  currency: z.string().trim().length(3).default("USD"),
  recurring_interval: z.enum(["month", "year"]).optional().nullable(),
  price_lookup_key: z.string().trim().max(200).optional().nullable(),
  sort_order: z.number().int().min(0).max(10000).default(0),
  active: z.boolean().default(true),
});

export const upsertCreditPackage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => packageSchema.parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const payload = {
      name: data.name,
      description: data.description ?? null,
      credits: data.credits,
      price_cents: data.price_cents,
      currency: data.currency.toUpperCase(),
      recurring_interval: data.recurring_interval ?? null,
      price_lookup_key: data.price_lookup_key ?? null,
      sort_order: data.sort_order,
      active: data.active,
    };
    if (data.id) {
      const { error } = await supabaseAdmin.from("credit_packages").update(payload).eq("id", data.id);
      if (error) throw new Error(error.message);
      return { ok: true as const, id: data.id };
    } else {
      const { data: row, error } = await supabaseAdmin
        .from("credit_packages")
        .insert(payload)
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      return { ok: true as const, id: row!.id };
    }
  });

export const deleteCreditPackage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await supabaseAdmin.from("credit_packages").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

// ============ Global transactions ============

export const listAllTransactions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      search: z.string().trim().max(200).optional(),
      reason: z.string().trim().max(50).optional(),
      limit: z.number().int().min(1).max(500).default(200),
    }).parse(i ?? {}),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    let q = supabaseAdmin
      .from("credit_transactions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(data.limit);
    if (data.reason) q = q.eq("reason", data.reason as any);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);

    const userIds = Array.from(new Set((rows ?? []).map((r) => r.user_id)));
    let userMap = new Map<string, { email: string; name: string | null }>();
    if (userIds.length) {
      const { data: list } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 200 });
      const { data: profs } = await supabaseAdmin
        .from("profiles").select("id, display_name, full_name").in("id", userIds);
      const profMap = new Map((profs ?? []).map((p) => [p.id, p.display_name ?? p.full_name ?? null]));
      list.users.forEach((u) => {
        if (userIds.includes(u.id)) userMap.set(u.id, { email: u.email ?? "", name: profMap.get(u.id) ?? null });
      });
    }

    let enriched = (rows ?? []).map((r) => ({
      ...r,
      user_email: userMap.get(r.user_id)?.email ?? "",
      user_name: userMap.get(r.user_id)?.name ?? null,
    }));

    if (data.search) {
      const s = data.search.toLowerCase();
      enriched = enriched.filter(
        (r) =>
          r.user_email.toLowerCase().includes(s) ||
          (r.user_name ?? "").toLowerCase().includes(s) ||
          (r.notes ?? "").toLowerCase().includes(s) ||
          (r.payment_reference ?? "").toLowerCase().includes(s),
      );
    }
    return { transactions: enriched };
  });

// ============ Bookstore books ============

const bookSchema = z.object({
  id: z.string().trim().min(2).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use a lowercase slug id"),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  title: z.string().trim().min(1).max(200),
  subtitle: z.string().trim().max(300).optional().nullable(),
  author: z.string().trim().min(1).max(200).default("Francis Osaji, PhD, MBA, CISM"),
  category: z.enum(["ai", "cybersecurity", "leadership"]),
  format: z.enum(["ebook", "paperback"]).default("ebook"),
  price_cents: z.number().int().min(0).max(100_000_000),
  pages: z.number().int().min(0).max(100_000).default(0),
  year: z.number().int().min(1990).max(2100).default(new Date().getFullYear()),
  blurb: z.string().trim().max(2000).optional().nullable(),
  topics: z.array(z.string().trim().min(1).max(60)).max(12).default([]),
  cover_from: z.string().trim().max(20).default("#1a2744"),
  cover_to: z.string().trim().max(20).default("#3d5a99"),
  cover_ink: z.string().trim().max(20).default("#eef3ff"),
  cover_image_url: z.string().trim().max(500).optional().nullable(),
  featured: z.boolean().default(false),
  active: z.boolean().default(true),
  sort_order: z.number().int().min(0).max(10000).default(100),
  /** When editing, keep the original id if renaming is not allowed via this flag */
  previous_id: z.string().trim().min(2).max(80).optional(),
});

export const listBookstoreBooks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const db = supabaseAdmin as any;
    const { data, error } = await db
      .from("bookstore_books")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("title", { ascending: true });
    if (error) throw new Error(error.message);
    return { books: data ?? [] };
  });

export const upsertBookstoreBook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => bookSchema.parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const db = supabaseAdmin as any;
    const slug = data.slug || data.id;
    const payload = {
      id: data.id,
      slug,
      title: data.title,
      subtitle: data.subtitle ?? "",
      author: data.author,
      category: data.category,
      format: data.format,
      price_cents: data.price_cents,
      pages: data.pages,
      year: data.year,
      blurb: data.blurb ?? "",
      topics: data.topics,
      cover_from: data.cover_from,
      cover_to: data.cover_to,
      cover_ink: data.cover_ink,
      cover_image_url: data.cover_image_url || null,
      featured: data.featured,
      active: data.active,
      sort_order: data.sort_order,
    };

    const existingId = data.previous_id || data.id;
    const { data: existing } = await db.from("bookstore_books").select("id").eq("id", existingId).maybeSingle();

    if (existing?.id) {
      if (existingId !== data.id) {
        const { error: delErr } = await db.from("bookstore_books").delete().eq("id", existingId);
        if (delErr) throw new Error(delErr.message);
        const { error: insErr } = await db.from("bookstore_books").insert(payload);
        if (insErr) throw new Error(insErr.message);
      } else {
        const { error } = await db.from("bookstore_books").update(payload).eq("id", data.id);
        if (error) throw new Error(error.message);
      }
      return { ok: true as const, id: data.id };
    }

    const { error } = await db.from("bookstore_books").insert(payload);
    if (error) throw new Error(error.message);
    return { ok: true as const, id: data.id };
  });

export const deleteBookstoreBook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().trim().min(1).max(80) }).parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const db = supabaseAdmin as any;
    const { error } = await db.from("bookstore_books").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });
