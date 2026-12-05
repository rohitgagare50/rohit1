import { corsHeaders, getRequestUser, getServiceClient, jsonResponse } from "../_shared/index.ts";

function escapeHtml(value: unknown) {
  return String(value ?? "").replace(/[&<>\"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] ?? character);
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  try {
    const user = await getRequestUser(request);
    const admin = getServiceClient();
    const { data: role, error: roleError } = await admin.from("user_roles")
      .select("role").eq("user_id", user.id).maybeSingle();
    if (roleError || role?.role !== "admin") return jsonResponse({ error: "Administrator access required." }, 403);

    const body = await request.json().catch(() => ({}));
    const documentId = String(body.document_id ?? "");
    if (!documentId) return jsonResponse({ error: "Document ID is required." }, 400);

    const { data: document, error: documentError } = await admin.from("documents")
      .select("id,doc_type,status,storage_path,certificate_id,enrollments(duration_months,profiles(full_name,email),internship_domains(name))")
      .eq("id", documentId).single();
    if (documentError || !document) return jsonResponse({ error: "Document was not found." }, 404);
    if (document.status !== "issued" || !document.storage_path) {
      return jsonResponse({ sent: false, reason: "Only issued documents with an uploaded PDF can be emailed." });
    }

    const apiKey = Deno.env.get("RESEND_API_KEY");
    const from = Deno.env.get("EMAIL_FROM");
    const profile = (document.enrollments as any)?.profiles;
    if (!apiKey || !from) return jsonResponse({ sent: false, reason: "Resend is not configured. The document is issued and available in the student dashboard." });
    if (!profile?.email) return jsonResponse({ sent: false, reason: "The student's email address is missing." });

    const { data: signed, error: signedError } = await admin.storage.from("internship-files")
      .createSignedUrl(document.storage_path, 60 * 60 * 24 * 7);
    if (signedError || !signed?.signedUrl) throw new Error("Could not create a secure document link.");

    const labels: Record<string, string> = {
      offer_letter: "Offer Letter",
      lor: "Letter of Recommendation (LOR)",
      internship_certificate: "Internship Certificate",
    };
    const label = labels[document.doc_type] ?? "Internship document";
    const certificateText = document.certificate_id
      ? `<p><strong>Certificate ID:</strong> ${escapeHtml(document.certificate_id)}</p>` : "";
    const siteUrl = (Deno.env.get("SITE_URL") ?? "").replace(/\/$/, "");
    const dashboardLink = siteUrl ? `<p><a href="${escapeHtml(`${siteUrl}/dashboard`)}">Open your student dashboard</a></p>` : "";
    const html = `<p>Hello ${escapeHtml(profile.full_name)},</p>
      <p>Your <strong>${escapeHtml(label)}</strong> has been issued by Inskillo Technologies.</p>
      ${certificateText}
      <p><a href="${escapeHtml(signed.signedUrl)}">Download your document (link valid for 7 days)</a></p>
      ${dashboardLink}
      <p>Regards,<br/>Inskillo Technologies</p>`;

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [profile.email], subject: `Your ${label} is ready`, html }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error("Resend document notification failed", result);
      return jsonResponse({ sent: false, reason: result?.message ?? "Email provider rejected the request." });
    }
    return jsonResponse({ sent: true, email_id: result?.id ?? null });
  } catch (error) {
    console.error("send-email-notification", error);
    return jsonResponse({ error: error instanceof Error ? error.message : "Unable to send document notification." }, 400);
  }
});
