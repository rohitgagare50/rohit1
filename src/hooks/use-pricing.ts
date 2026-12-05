import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { INTERNSHIP_PACKAGES } from "@/lib/internship-catalog";

export function usePricing() {
  const [packages, setPackages] = useState<Array<{ months: number; priceInr: number }>>(
    INTERNSHIP_PACKAGES.map((item) => ({ months: item.months, priceInr: item.priceInr })),
  );
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const { data, error } = await (supabase as any).from("internship_packages").select("months,price_inr").eq("active", true).order("months");
        if (!error && data?.length && alive) setPackages(data.map((item: { months: number; price_inr: number }) => ({ months: item.months, priceInr: Number(item.price_inr) })));
      } catch { /* Use the published default prices until Supabase is configured. */ }
    })();
    return () => { alive = false; };
  }, []);
  return packages;
}
