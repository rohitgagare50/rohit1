import { supabase } from "@/integrations/supabase/client";
import { startCashfreeCheckout } from "@/lib/cashfree";

export type EnrollmentProfile = {
  full_name: string;
  age: number | string | null;
  mobile: string;
  email?: string | null;
  college_name: string;
  course: string;
};

export async function beginEnrollmentPayment(input: {
  domainSlug: string;
  months: number;
  profile: EnrollmentProfile;
  enrollmentId?: string | null;
}) {
  if (!input.domainSlug) throw new Error("Select an internship domain before payment.");
  if (![1, 2, 3].includes(Number(input.months))) throw new Error("Select a valid internship duration.");

  const { data, error } = await supabase.functions.invoke("create-cashfree-order", {
    body: {
      domain_slug: input.domainSlug,
      months: Number(input.months),
      enrollment_id: input.enrollmentId ?? undefined,
      profile: input.profile,
    },
  });
  if (error) throw new Error(error.message || "Could not create the Cashfree payment order.");
  if (!data?.payment_session_id) throw new Error(data?.error || "Cashfree did not return a payment session.");

  // The pending enrollment is now stored server-side, so the sign-up metadata is no longer needed.
  await supabase.auth.updateUser({ data: { selected_domain_slug: null, selected_duration_months: null } });
  await startCashfreeCheckout(data.payment_session_id, data.mode === "production" ? "production" : "sandbox");
  return data;
}
