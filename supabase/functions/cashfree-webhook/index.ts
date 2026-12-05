import { cashfreeConfig, corsHeaders, getCashfreePayments, getServiceClient, jsonResponse, processSuccessfulPayment } from "../_shared/index.ts";

async function verifySignature(secret: string, timestamp: string, rawBody: string, received: string) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(timestamp + rawBody));
  const bytes = new Uint8Array(signature);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const expected = btoa(binary);
  if (expected.length !== received.length) return false;
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) mismatch |= expected.charCodeAt(i) ^ received.charCodeAt(i);
  return mismatch === 0;
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-webhook-signature") ?? "";
    const timestamp = request.headers.get("x-webhook-timestamp") ?? "";
    const config = cashfreeConfig();
    if (!signature || !timestamp || !(await verifySignature(config.clientSecret, timestamp, rawBody, signature))) {
      return jsonResponse({ error: "Invalid Cashfree webhook signature." }, 401);
    }
    const payload = JSON.parse(rawBody);
    const orderId = payload?.data?.order?.order_id;
    if (!orderId || payload?.type !== "PAYMENT_SUCCESS_WEBHOOK") return jsonResponse({ received: true, ignored: true });
    const admin = getServiceClient();
    const { data: payment, error } = await admin.from("payments").select("*").eq("order_id", orderId).maybeSingle();
    if (error || !payment) return jsonResponse({ error: "Order not found." }, 404);
    const { payments } = await getCashfreePayments(orderId);
    const success = payments.find((item: any) => item.payment_status === "SUCCESS" && Number(item.payment_amount) === Number(payment.amount_inr) && (item.payment_currency ?? "INR") === "INR");
    if (!success) return jsonResponse({ error: "Cashfree payment is not confirmed as successful." }, 409);
    const result = await processSuccessfulPayment(orderId, String(success.cf_payment_id ?? payload?.data?.payment?.cf_payment_id ?? ""), payload);
    return jsonResponse({ received: true, ...result });
  } catch (error) {
    console.error("cashfree-webhook", error);
    return jsonResponse({ error: error instanceof Error ? error.message : "Webhook processing failed." }, 500);
  }
});
