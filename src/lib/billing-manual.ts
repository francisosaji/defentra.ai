/** Manual top-up details shown on Billing → Add credits. Update these when the bank or PayPal account changes. */
export const MANUAL_BILLING = {
  supportEmail: "support@defentra.ai",
  paypalEmail: "support@defentra.ai",
  bank: {
    accountName: "Defentra",
    bankName: "Provided after you email support",
    accountNumber: "Email support@defentra.ai for the current account number",
    routingOrSort: "Included in the reply from support",
    swift: "Included in the reply from support",
    reference: "Your Defentra login email",
  },
} as const;

export const DISPLAY_CREDIT_PACKS = [
  { name: "Starter", credits: 100, price_cents: 1000, desc: "For one-off assessments.", lookup_key: "credits_starter_onetime" },
  { name: "Pro", credits: 500, price_cents: 4000, desc: "Bigger engagements.", lookup_key: "credits_pro_onetime" },
  { name: "Business", credits: 2000, price_cents: 12000, desc: "Whole-team scanning.", lookup_key: "credits_business_onetime" },
  { name: "Enterprise", credits: 5000, price_cents: 25000, desc: "Best value per credit.", lookup_key: "credits_enterprise_onetime" },
] as const;

export const DISPLAY_SUBSCRIPTION_PACKS = [
  {
    name: "Pro Monthly",
    credits: 600,
    price_cents: 2900,
    desc: "600 credits added every month. Cancel anytime.",
    lookup_key: "pro_monthly",
    recurring_interval: "month",
  },
] as const;

export function manualPaymentMailto(opts: {
  userEmail: string;
  packName?: string;
  credits?: number;
}): string {
  const subject = encodeURIComponent(`Credit top-up — ${opts.userEmail}`);
  const body = encodeURIComponent(
    [
      "I have sent a manual payment for Defentra credits.",
      "",
      `Account email: ${opts.userEmail}`,
      opts.packName ? `Pack: ${opts.packName}` : "Pack: (tell us which pack)",
      opts.credits != null ? `Credits: ${opts.credits}` : "",
      "Payment method: PayPal / bank (circle one)",
      "Transaction / reference ID:",
      "Amount:",
      "",
      "Please add the credits after you confirm the payment.",
    ]
      .filter(Boolean)
      .join("\n"),
  );
  return `mailto:${MANUAL_BILLING.supportEmail}?subject=${subject}&body=${body}`;
}
