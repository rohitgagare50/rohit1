import { getCashfreePayments, getRequestUser, getServiceClient, jsonResponse, corsHeaders, processSuccessfulPayment } from "../_shared/index.ts";

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);
  try {
    const user = await getRequestUser(request);
    const { order_id: orderId } = await request.json();
    if (!orderId || typeof orderId !== "string") return jsonResponse({ error: "Missing payment order ID." }, 400);
    const admin = getServiceClient();
    const { data: payment, error } = await admin.from("payments").select("*").eq("order_id", orderId).eq("user_id", user.id).maybeSingle();
    if (error || !payment) return jsonResponse({ error: "This payment order does not belong to your account." }, 404);
    const { payments } = await getCashfreePayments(orderId);
    const success = payments.find((item: any) => item.payment_status === "SUCCESS" && Number(item.payment_amount) === Number(payment.amount_inr) && (item.payment_currency ?? "INR") === "INR");
    if (!success) {
      const pending = payments.some((item: any) => item.payment_status === "PENDING");
      await admin.from("payments").update({ status: pending ? "pending" : "failed", updated_at: new Date().toISOString() }).eq("id", payment.id);
      return jsonResponse({ status: pending ? "pending" : "not_paid", message: pending ? "Payment is still processing. Refresh this page shortly." : "Cashfree has not confirmed a successful payment." });
    }
    const activation = await processSuccessfulPayment(orderId, String(success.cf_payment_id ?? ""), { source: "payment-verification" });
    return jsonResponse({ status: "paid", message: "Payment verified and internship activated.", ...activation });
  } catch (error) {
    console.error("verify-cashfree-payment", error);
    return jsonResponse({ error: error instanceof Error ? error.message : "Payment verification failed." }, 400);
  }
});
