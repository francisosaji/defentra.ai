import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { User } from "@supabase/supabase-js";
import { isPlatformOwnerEmail } from "@/lib/platform";

export function useIsAdmin(user: User | null) {
  const owner = isPlatformOwnerEmail(user?.email);
  const [isAdmin, setIsAdmin] = useState(owner);
  const [loading, setLoading] = useState(!owner);
  useEffect(() => {
    let alive = true;
    if (!user) { setIsAdmin(false); setLoading(false); return; }
    if (isPlatformOwnerEmail(user.email)) {
      setIsAdmin(true);
      setLoading(false);
      return;
    }
    setLoading(true);
    supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .maybeSingle()
      .then(({ data }) => {
        if (!alive) return;
        setIsAdmin(!!data);
        setLoading(false);
      });
    return () => { alive = false; };
  }, [user]);
  return { isAdmin, loading };
}
