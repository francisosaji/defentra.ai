import { startOAuthSignIn } from "@/lib/oauth";

type SignInOptions = {
  redirect_uri?: string;
  extraParams?: Record<string, string>;
};

export const lovable = {
  auth: {
    signInWithOAuth: async (
      provider: "google" | "apple" | "microsoft" | "lovable",
      opts?: SignInOptions,
    ) => {
      return startOAuthSignIn(provider, opts?.redirect_uri);
    },
  },
};
