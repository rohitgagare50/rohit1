import { useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SiteLayout } from "@/components/site-layout";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/forgot-password")({ component: ForgotPasswordPage, head: () => ({ meta: [{ title: "Reset Password | Inskillo Technologies" }] }) });
function ForgotPasswordPage() {
  const [email, setEmail] = useState(""); const [message, setMessage] = useState(""); const [error, setError] = useState(""); const [loading, setLoading] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) { event.preventDefault(); setLoading(true); setMessage(""); setError(""); try { const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: `${window.location.origin}/reset-password` }); if (resetError) throw resetError; setMessage("If an account exists for this email, a password reset link has been sent."); } catch (e) { setError(e instanceof Error ? e.message : "Could not request a reset link."); } finally { setLoading(false); } }
  return <SiteLayout><section className="mx-auto max-w-md px-4 py-14 sm:px-6 md:py-20"><div className="rounded-2xl border border-border bg-white p-8 shadow-sm"><div className="flex size-12 items-center justify-center rounded-2xl bg-orange-100 text-primary"><Mail/></div><h1 className="mt-5 text-2xl font-extrabold text-brand-navy">Forgot password?</h1><p className="mt-2 text-sm leading-6 text-muted-foreground">Enter your registration email and we will send a password reset link.</p><form onSubmit={submit} className="mt-6 space-y-4"><div className="space-y-2"><Label htmlFor="email">Email address</Label><Input id="email" type="email" required value={email} onChange={(e)=>setEmail(e.target.value)} placeholder="name@example.com"/></div>{message && <p className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{message}</p>}{error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}<Button className="w-full" type="submit" disabled={loading}>{loading ? "Sending..." : "Send reset link"}</Button></form><Link to="/login" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary"><ArrowLeft className="size-4"/> Back to login</Link></div></section></SiteLayout>;
}
