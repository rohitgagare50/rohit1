import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { INTERNSHIP_DOMAINS } from "@/lib/internship-catalog";

export function useDomains() {
  const [domains, setDomains] = useState<Array<{ name: string; slug: string }>>(
    INTERNSHIP_DOMAINS.map((item) => ({ name: item.name, slug: item.slug })),
  );
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const { data, error } = await (supabase as any).from("internship_domains").select("name,slug").eq("active", true).order("name");
        if (!error && data?.length && alive) setDomains(data);
      } catch { /* Keep the bundled catalogue if Supabase is not configured yet. */ }
    })();
    return () => { alive = false; };
  }, []);
  return domains;
}
