import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { startOAuthSignIn } from "@/lib/oauth";

export const Route = createFileRoute("/~oauth/initiate")({
  validateSearch: (search: Record<string, unknown>) => ({
    provider: typeof search.provider === "string" ? search.provider : "google",
    redirect_uri: typeof search.redirect_uri === "string" ? search.redirect_uri : undefined,
  }),
  component: OAuthInitiatePage,
});

function OAuthInitiatePage() {
  const { provider, redirect_uri } = Route.useSearch();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const allowed = provider === "google" || provider === "apple" || provider === "microsoft";
    if (!allowed) {
      setError("Unsupported sign-in provider.");
      return;
    }
    startOAuthSignIn(provider, redirect_uri).then((result) => {
      if (result.error) setError(result.error.message);
    });
  }, [provider, redirect_uri]);

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="toon-card max-w-md p-8 text-center">
        {error ? (
          <>
            <h1 className="font-display text-xl font-bold">Google sign-in failed</h1>
            <p className="mt-2 text-sm text-muted-foreground">{error}</p>
            <a href="/login" className="toon-btn mt-6 inline-block bg-primary px-5 py-2 text-primary-foreground">
              Back to sign in
            </a>
          </>
        ) : (
          <p className="font-semibold text-muted-foreground">Continuing to Google…</p>
        )}
      </div>
    </div>
  );
}
