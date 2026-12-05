import { cashfreeConfig, corsHeaders, getRequestUser, getServiceClient, jsonResponse } from "../_shared/index.ts";

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  let createdEnrollmentId: string | null = null;
  try {
    const user = await getRequestUser(request);
    if (!user.email) return jsonResponse({ error: "An email address is required on your account before payment." }, 400);

    const body = await request.json();
    const domainSlug = String(body.domain_slug ?? "");
    const months = Number(body.months);
    const profile = body.profile ?? {};
    const requestedEnrollmentId = typeof body.enrollment_id === "string" ? body.enrollment_id : null;
    if (![1, 2, 3].includes(months)) return jsonResponse({ error: "Choose a valid internship duration." }, 400);
    if (!domainSlug) return jsonResponse({ error: "Choose an internship domain." }, 400);

    const requiredProfile = [profile.full_name, profile.mobile, profile.college_name, profile.course];
    if (requiredProfile.some((value) => !String(value ?? "").trim())) return jsonResponse({ error: "Complete all registration details before payment." }, 400);
    if (!Number.isInteger(Number(profile.age)) || Number(profile.age) < 16 || Number(profile.age) > 100) return jsonResponse({ error: "Enter a valid age." }, 400);
    if (!/^[6-9]\d{9}$/.test(String(profile.mobile))) return jsonResponse({ error: "Enter a valid 10-digit mobile number." }, 400);
    if (String(profile.full_name).trim().length > 120 || String(profile.college_name).trim().length > 180 || String(profile.course).trim().length > 120) {
      return jsonResponse({ error: "One or more registration fields are too long." }, 400);
    }

    // Check credentials before creating any pending enrollment records.
    const config = cashfreeConfig();
    const admin = getServiceClient();
    const [{ data: domain, error: domainError }, { data: pack, error: packageError }] = await Promise.all([
      admin.from("internship_domains").select("id,name,slug").eq("slug", domainSlug).eq("active", true).single(),
      admin.from("internship_packages").select("months,price_inr").eq("months", months).eq("active", true).single(),
    ]);
    if (domainError || !domain) return jsonResponse({ error: "The selected internship domain is unavailable." }, 400);
    if (packageError || !pack) return jsonResponse({ error: "This internship package is currently unavailable." }, 400);

    const { error: profileError } = await admin.from("profiles").upsert({
      id: user.id,
      full_name: String(profile.full_name).trim(),
      age: Number(profile.age),
      mobile: String(profile.mobile),
      email: user.email.toLowerCase(),
      college_name: String(profile.college_name).trim(),
      course: String(profile.course).trim(),
      updated_at: new Date().toISOString(),
    }, { onConflict: "id" });
    if (profileError) throw profileError;

    let enrollmentId = requestedEnrollmentId;
    let amountInr = Number(pack.price_inr);
    if (!requestedEnrollmentId) {
      // Reuse an existing pending application if the student retries after email confirmation or a checkout interruption.
      const { data: pending } = await admin.from("enrollments").select("id,amount_inr")
        .eq("user_id", user.id).eq("domain_id", domain.id).eq("duration_months", months)
        .eq("status", "pending_payment").order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (pending) {
        enrollmentId = pending.id;
        amountInr = Number(pending.amount_inr);
      }
    }
    if (requestedEnrollmentId) {
      const { data: existing, error: existingError } = await admin.from("enrollments")
        .select("id,user_id,domain_id,duration_months,amount_inr,status")
        .eq("id", requestedEnrollmentId).eq("user_id", user.id).maybeSingle();
      if (existingError || !existing) return jsonResponse({ error: "The pending internship enrollment was not found." }, 404);
      if (existing.status !== "pending_payment" || existing.domain_id !== domain.id || existing.duration_months !== months) {
        return jsonResponse({ error: "This enrollment is no longer available for payment. Please start a new application." }, 409);
      }
      amountInr = Number(existing.amount_inr);
    }
    if (!enrollmentId) {
      enrollmentId = crypto.randomUUID();
      const { error: enrollmentError } = await admin.from("enrollments").insert({
        id: enrollmentId,
        user_id: user.id,
        domain_id: domain.id,
        duration_months: months,
        amount_inr: amountInr,
        status: "pending_payment",
      });
      if (enrollmentError) throw enrollmentError;
      createdEnrollmentId = enrollmentId;
    }

    const orderId = `insk_${crypto.randomUUID().replaceAll("-", "").slice(0, 24)}`;
    const siteUrl = (Deno.env.get("SITE_URL") ?? request.headers.get("origin") ?? new URL(request.url).origin).replace(/\/$/, "");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    if (!supabaseUrl || !enrollmentId) throw new Error("Supabase function environment is incomplete.");

    const createResponse = await fetch(`${config.baseUrl}/orders`, {
      method: "POST",
      headers: {
        "x-client-id": config.clientId,
        "x-client-secret": config.clientSecret,
        "x-api-version": "2025-01-01",
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        order_id: orderId,
        order_amount: amountInr,
        order_currency: "INR",
        customer_details: {
          customer_id: user.id,
          customer_name: String(profile.full_name).trim().slice(0, 100),
          customer_email: user.email,
          customer_phone: String(profile.mobile),
        },
        order_meta: {
          return_url: `${siteUrl}/payment/result?order_id={order_id}`,
          notify_url: `${supabaseUrl}/functions/v1/cashfree-webhook`,
        },
        order_note: `${domain.name} internship - ${months} month(s)`,
      }),
    });
    const cashfreeBody = await createResponse.json().catch(() => ({}));
    if (!createResponse.ok || !cashfreeBody.payment_session_id) {
      if (createdEnrollmentId) await admin.from("enrollments").update({ status: "cancelled" }).eq("id", createdEnrollmentId);
      return jsonResponse({ error: cashfreeBody.message ?? cashfreeBody.type ?? "Cashfree could not create the payment order." }, 502);
    }

    const { error: paymentError } = await admin.from("payments").insert({
      enrollment_id: enrollmentId,
      user_id: user.id,
      order_id: orderId,
      amount_inr: amountInr,
      currency: "INR",
      status: "created",
      payment_session_id: cashfreeBody.payment_session_id,
    });
    if (paymentError) {
      if (createdEnrollmentId) await admin.from("enrollments").update({ status: "cancelled" }).eq("id", createdEnrollmentId);
      throw paymentError;
    }
    return jsonResponse({ enrollment_id: enrollmentId, order_id: orderId, payment_session_id: cashfreeBody.payment_session_id, mode: config.mode, amount_inr: amountInr });
  } catch (error) {
    console.error("create-cashfree-order", error);
    return jsonResponse({ error: error instanceof Error ? error.message : "Unable to create payment order." }, 400);
  }
});
