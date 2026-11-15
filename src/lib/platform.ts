/** Platform owners are always staff (admin console) and cannot be demoted. */
export const PLATFORM_OWNERS = [
  { email: "donfrancis89@gmail.com", credits: 100_000 },
] as const;

/** These accounts must never hold the admin role. */
export const BLOCKED_ADMIN_EMAILS = ["hostnetsystems@gmail.com"] as const;

export type PlatformOwner = (typeof PLATFORM_OWNERS)[number];

export function platformOwnerFor(email?: string | null): PlatformOwner | null {
  if (!email) return null;
  const needle = email.trim().toLowerCase();
  return PLATFORM_OWNERS.find((owner) => owner.email === needle) ?? null;
}

export function isPlatformOwnerEmail(email?: string | null): boolean {
  return !!platformOwnerFor(email);
}

export function isBlockedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const needle = email.trim().toLowerCase();
  return BLOCKED_ADMIN_EMAILS.some((blocked) => blocked === needle);
}
