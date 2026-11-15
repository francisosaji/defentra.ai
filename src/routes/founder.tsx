import { createFileRoute, redirect } from "@tanstack/react-router";

/** Old URL kept as a redirect for bookmarks and search results. */
export const Route = createFileRoute("/founder")({
  beforeLoad: () => {
    throw redirect({ to: "/francis-osaji", replace: true });
  },
});
