import { createClient } from "npm:@supabase/supabase-js@2";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-webhook-signature, x-webhook-timestamp",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

function getDefaultKeyFromSet(secretName: string) {
  const raw = Deno.env.get(secretName);
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed?.default === "string") return parsed.default;
    const firstString = Object.values(parsed ?? {}).find((value) => typeof value === "string");
    return typeof firstString === "string" ? firstString : undefined;
  } catch {
    return raw;
  }
}

export function getServiceClient() {
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? getDefaultKeyFromSet("SUPABASE_SECRET_KEYS");
  if (!url || !serviceKey) throw new Error("Supabase service environment is not configured. Check the Supabase secret/service key settings.");
  return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function getRequestUser(request: Request) {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) throw new Error("Please sign in to continue.");
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? getDefaultKeyFromSet("SUPABASE_PUBLISHABLE_KEYS");
  if (!url || !anonKey) throw new Error("Supabase authentication environment is not configured.");
  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await userClient.auth.getUser();
  if (error || !data.user) throw new Error("Your login session is invalid or expired. Please log in again.");
  return data.user;
}

export function cashfreeConfig() {
  const clientId = Deno.env.get("CASHFREE_CLIENT_ID");
  const clientSecret = Deno.env.get("CASHFREE_CLIENT_SECRET");
  const mode = Deno.env.get("CASHFREE_ENV") === "production" ? "production" : "sandbox";
  if (!clientId || !clientSecret) throw new Error("Cashfree API keys are not configured in Supabase Edge Function secrets.");
  return { clientId, clientSecret, mode, baseUrl: mode === "production" ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg" };
}

export async function getCashfreePayments(orderId: string) {
  const config = cashfreeConfig();
  const response = await fetch(`${config.baseUrl}/orders/${encodeURIComponent(orderId)}/payments`, {
    headers: { "x-client-id": config.clientId, "x-client-secret": config.clientSecret, "x-api-version": "2025-01-01", Accept: "application/json" },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body?.message ?? `Cashfree payment lookup failed (${response.status}).`);
  return { config, payments: Array.isArray(body) ? body : [] };
}

function addMonths(date: Date, months: number) {
  const result = new Date(date);
  const day = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() + months);
  const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(day, lastDay));
  return result;
}


async function sendResendEmail(to: string, subject: string, html: string) {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("EMAIL_FROM");
  if (!apiKey || !from) return { sent: false, reason: "Resend is not configured." };
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, html }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error("Resend delivery error", result);
    return { sent: false, reason: result?.message ?? "Email provider rejected the request." };
  }
  return { sent: true, id: result?.id ?? null };
}

function escapeHtml(value: unknown) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] ?? character);
}

export async function processSuccessfulPayment(orderId: string, cfPaymentId: string | null, webhookPayload: unknown = null) {
  const admin = getServiceClient();
  const { data: payment, error: paymentError } = await admin.from("payments").select("*").eq("order_id", orderId).maybeSingle();
  if (paymentError || !payment) throw new Error("Payment order was not found in Inskillo records.");
  const { data: enrollment, error: enrollmentError } = await admin.from("enrollments").select("*, internship_domains(id,name,slug)").eq("id", payment.enrollment_id).single();
  if (enrollmentError || !enrollment) throw new Error("The related internship enrollment was not found.");

  const { error: markPaidError } = await admin.from("payments").update({ status: "paid", cf_payment_id: cfPaymentId, paid_at: new Date().toISOString(), webhook_payload: webhookPayload, updated_at: new Date().toISOString() }).eq("id", payment.id);
  if (markPaidError) throw markPaidError;

  if (enrollment.status !== "completed") {
    const now = enrollment.activated_at ? new Date(enrollment.activated_at) : new Date();
    const end = enrollment.ends_at ? new Date(enrollment.ends_at) : addMonths(now, enrollment.duration_months);
    const { error: activationError } = await admin.from("enrollments").update({ status: "active", starts_at: enrollment.starts_at ?? now.toISOString(), ends_at: enrollment.ends_at ?? end.toISOString(), activated_at: enrollment.activated_at ?? now.toISOString(), updated_at: new Date().toISOString() }).eq("id", enrollment.id);
    if (activationError) throw activationError;
  }

  const { data: templates, error: templateError } = await admin.from("task_templates").select("id,title").eq("domain_id", enrollment.domain_id).eq("active", true).order("sort_order", { ascending: true }).order("created_at", { ascending: true });
  if (templateError) throw templateError;
  const required = enrollment.duration_months === 1 ? 2 : enrollment.duration_months === 2 ? 3 : 4;
  const available = templates ?? [];
  const selected = available.slice(0, required);
  if (selected.length) {
    const rows = selected.map((template) => ({ enrollment_id: enrollment.id, task_template_id: template.id, status: "pending" }));
    const { error: taskError } = await admin.from("assigned_tasks").upsert(rows, { onConflict: "enrollment_id,task_template_id", ignoreDuplicates: true });
    if (taskError) throw taskError;
  }
  const note = selected.length < required
    ? `Only ${selected.length} of ${required} required task entries are available for this domain. The admin must finish configuring the four tasks in the domain PDF.`
    : null;
  const { count, error: countError } = await admin.from("assigned_tasks").select("id", { count: "exact", head: true }).eq("enrollment_id", enrollment.id);
  if (countError) throw countError;
  const { error: enrollmentTaskError } = await admin.from("enrollments").update({ tasks_required_count: required, tasks_assigned_count: count ?? selected.length, task_assignment_complete: (count ?? selected.length) >= required, task_assignment_note: note }).eq("id", enrollment.id);
  if (enrollmentTaskError) throw enrollmentTaskError;

  const { error: docsError } = await admin.from("documents").upsert([
    { enrollment_id: enrollment.id, doc_type: "offer_letter", status: "pending" },
    { enrollment_id: enrollment.id, doc_type: "lor", status: "pending" },
    { enrollment_id: enrollment.id, doc_type: "internship_certificate", status: "pending" },
  ], { onConflict: "enrollment_id,doc_type", ignoreDuplicates: true });
  if (docsError) throw docsError;

  // Optional transactional notification. The payment activation remains successful if email is not configured.
  const apiKey = Deno.env.get("RESEND_API_KEY");
  const emailFrom = Deno.env.get("EMAIL_FROM");
  if (apiKey && emailFrom) {
    try {
      const { data: profile } = await admin.from("profiles").select("full_name,email").eq("id", enrollment.user_id).maybeSingle();
      const { data: assigned } = await admin.from("assigned_tasks").select("task_templates(title,storage_path)").eq("enrollment_id", enrollment.id);
      const links: string[] = [];
      for (const row of assigned ?? []) {
        const template = (row as any).task_templates;
        if (!template?.storage_path) continue;
        const { data: signed } = await admin.storage.from("internship-files").createSignedUrl(template.storage_path, 60 * 60 * 24 * 7);
        if (signed?.signedUrl) links.push(`<li><a href="${signed.signedUrl}">${escapeHtml(template.title)}</a></li>`);
      }
      const siteUrl = Deno.env.get("SITE_URL") ?? "";
      if (profile?.email) {
        await sendResendEmail(profile.email, "Your Inskillo internship is active", `<p>Hello ${escapeHtml(profile.full_name)},</p><p>Your payment is verified and your ${escapeHtml(enrollment.internship_domains?.name)} internship is active.</p><p>Sign in to your dashboard: <a href="${siteUrl}/dashboard">Open student dashboard</a></p><p>Your task PDFs:</p><ul>${links.join("") || "<li>Sign in to your dashboard to view assigned tasks.</li>"}</ul><p>Task download links expire after 7 days. You can always access the files from your dashboard.</p>`);
      }
    } catch (emailError) { console.error("Task assignment email could not be sent", emailError); }
  }
  return { enrollmentId: enrollment.id, assigned: count ?? selected.length, required, assignmentComplete: (count ?? selected.length) >= required };
}

export function requiredTasks(months: number) {
  return months === 1 ? 2 : months === 2 ? 3 : 4;
}
