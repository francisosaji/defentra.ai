import type { Provider } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type CloudProvider = "google" | "apple" | "microsoft" | "lovable";

function toSupabaseProvider(provider: CloudProvider): Provider {
  if (provider === "microsoft") return "azure";
  return provider as Provider;
}

export async function startOAuthSignIn(
  provider: CloudProvider,
  redirectTo?: string,
): Promise<{ error: Error | null; redirected?: boolean }> {
  if (provider === "lovable") {
    return {
      error: new Error("Lovable Cloud Auth is not available on this host. Use Google to continue."),
    };
  }

  const dest = redirectTo ?? (typeof window !== "undefined" ? `${window.location.origin}/app` : undefined);
  const { error } = await supabase.auth.signInWithOAuth({
    provider: toSupabaseProvider(provider),
    options: { redirectTo: dest },
  });

  if (error) return { error: new Error(error.message) };
  return { error: null, redirected: true };
}
