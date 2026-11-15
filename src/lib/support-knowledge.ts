type ChatMsg = { role: "user" | "assistant"; content: string };

function lastUserText(messages: ChatMsg[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === "user") return messages[i].content.trim();
  }
  return "";
}

function has(q: string, ...needles: string[]) {
  return needles.some((n) => q.includes(n));
}

/** On-site assistant when no third-party AI key is set. Knowledge is Defentra product docs only. */
export function localSupportReply(messages: ChatMsg[]): string {
  const q = lastUserText(messages).toLowerCase();

  if (!q || /^(hi|hey|hello|yo)\b/.test(q) || has(q, "good morning", "good evening", "whats up", "what's up")) {
    return [
      "Hi — I'm the Defentra Assistant. I can help you:",
      "• Create an account (100 free credits on signup)",
      "• Choose a scan (domain, web app, IP, network, or email) and verify you own the target",
      "• Understand credits, billing, and findings",
      "",
      "Tap Sign up in this chat, or tell me what you want to scan.",
    ].join("\n");
  }

  if (has(q, "sign up", "signup", "register", "create an account", "create account", "get started", "free trial")) {
    return [
      "You can create an account right here: tap Sign up in the chat header.",
      "",
      "You'll get 100 credits on signup, no card required. Then:",
      "1. Confirm email (if asked) and sign in",
      "2. Verify you own the target (DNS TXT or a verification file)",
      "3. Launch your first scan",
      "",
      "Don't paste your password in chat — use the Sign up form.",
    ].join("\n");
  }

  if (has(q, "credit", "pricing", "price", "cost", "how much", "pack")) {
    return [
      "Defentra uses credits. Each scan deducts credits by type and depth (quick / standard / deep).",
      "",
      "Examples: email is cheapest (1–5 credits). A deep network audit costs more (up to 50).",
      "New accounts get 100 credits. Buy more on Billing after you sign in — cards via Stripe, or we can grant credits after a confirmed bank/PayPal payment.",
      "",
      "The scan form shows the exact cost before you launch.",
    ].join("\n");
  }

  if (has(q, "verif", "dns", "txt", "ownership", "i own", "authoris", "authoriz")) {
    return [
      "You can only scan assets you own. Verify first — Launch scan stays disabled until it succeeds.",
      "",
      "Domains / web apps: add a DNS TXT record at _defentra-verification.<domain> with value defentra-verification=<token>, or host the token as /defentra-verification.txt (or /.well-known/...).",
      "IPs / networks: publish that token file, header, or meta tag on the public host (DNS TXT cannot prove an IP).",
      "Email scans: no ownership check (public breach data), but we still log and rate-limit them.",
    ].join("\n");
  }

  if (has(q, "email")) {
    return [
      "An email scan checks whether the address showed up in known public breaches, plus SPF/DKIM/DMARC on its domain.",
      "It does not send mail or guess passwords. Cost is 1 / 2 / 5 credits for quick / standard / deep.",
      "No ownership file is required for email. After the scan, rotate passwords and turn on MFA if the address was exposed.",
    ].join("\n");
  }

  if (has(q, "web app", "webapp", "website", "https", "owasp", "header")) {
    return [
      "A web app scan fetches live TLS, HTTP security headers, cookies, CORS, and DNS evidence for a URL you own, then maps issues to OWASP Top 10.",
      "Defentra does not send exploits or injection payloads. Verify the site first, then pick a depth. Standard is a good default.",
    ].join("\n");
  }

  if (has(q, "network", "cidr", "range")) {
    return [
      "A network scan covers a CIDR or IP range, but from Defentra's cloud we check the verified public base host — not every private LAN address.",
      "Verify that public IP first. Deep network scans cost more credits (up to 50) because they do more live checks.",
    ].join("\n");
  }

  if (has(q, " ip", "ip ", "port", "ipv4", "ipv6")) {
    return [
      "An IP scan does TCP connects on a small set of ports (more ports on deeper scans), then HTTP/TLS if a web service answers.",
      "No banners, exploits, or password guesses. Verify the IP with a token file/header on that host before launch.",
    ].join("\n");
  }

  if (has(q, "domain", "dmarc", "spf", "dkim", "dns")) {
    return [
      "A domain scan checks live DNS hygiene (SPF, DKIM, DMARC, CAA), TLS, HTTP security headers, cookies, CORS, and whether common files like /.env return 200.",
      "That catches expired certs, weak email auth, and easy exposures. Verify the domain with DNS TXT or a verification file, then launch.",
    ].join("\n");
  }

  if (has(q, "scan", "how it work", "how does", "what do you")) {
    return [
      "Defentra runs authorized, evidence-based checks on assets you own: domains, web apps, IPs, networks, and emails.",
      "You verify ownership, pick a depth, spend credits, and get findings with severity, plain-language explanation, and fix steps — plus a 0–100 risk score.",
      "We collect live evidence. We do not invent issues or run exploits.",
      "",
      "Which target type are you scanning?",
    ].join("\n");
  }

  if (has(q, "bill", "stripe", "paypal", "refund", "invoice", "payment")) {
    return [
      "Billing is in the app under Billing after you sign in. Cards go through Stripe.",
      "For bank, PayPal, or Venmo, pay then ask an admin to grant credits with the payment reference — or tap Human in this chat and we'll take a ticket.",
      "Refunds and account-specific billing need a person. Use the Human button so Level 3 can email you.",
    ].join("\n");
  }

  if (has(q, "password", "login", "sign in", "can't get in", "locked", "2fa")) {
    return [
      "Use Sign in on defentra.ai. Forgot password? There's a reset link on that page.",
      "If you're locked out or need the login email changed, tap Human — an admin can update the address or send a recovery link. Don't send passwords in chat.",
    ].join("\n");
  }

  if (has(q, "human", "person", "real support", "agent", "talk to", "escalate", "help me")) {
    return [
      "Tap Human in the chat header. Share your name, email, and what you need — we attach this transcript and email you from support.",
      "That's the right path for refunds, account recovery, or anything I can't verify.",
    ].join("\n");
  }

  return [
    "I can help with scans, verification, credits, signup, and how findings work.",
    "",
    "Try asking: “How do I verify my domain?”, “What does an email scan check?”, or “How do credits work?”",
    "For account-specific issues, tap Human. To create an account, tap Sign up.",
  ].join("\n");
}
