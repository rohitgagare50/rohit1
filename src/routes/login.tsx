import { useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SiteLayout } from "@/components/site-layout";
import { supabase } from "@/integrations/supabase/client";
import { beginEnrollmentPayment } from "@/lib/enrollment-payment";

export const Route = createFileRoute("/login")({ head: () => ({ meta: [{ title: "Student Login | Inskillo Technologies" }] }), component: LoginPage });

function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [loading, setLoading] = useState(false); const [message, setMessage] = useState(""); const [signedIn, setSignedIn] = useState(false);
  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setLoading(true); setMessage("");
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
      if (error) throw error;
      const { data: roleData } = await (supabase as any).from("user_roles").select("role").eq("user_id", data.user.id).maybeSingle();
      if (roleData?.role === "admin") { await navigate({ to: "/admin" }); return; }
      const meta = data.user.user_metadata ?? {};
      if (meta.selected_domain_slug && Number(meta.selected_duration_months) >= 1) {
        try {
          await beginEnrollmentPayment({
            domainSlug: String(meta.selected_domain_slug),
            months: Number(meta.selected_duration_months),
            profile: { full_name: String(meta.full_name ?? ""), age: meta.age ?? null, mobile: String(meta.mobile ?? ""), email: data.user.email, college_name: String(meta.college_name ?? ""), course: String(meta.course ?? "") },
          });
          return;
        } catch (paymentError) {
          setSignedIn(true);
          setMessage(`You are signed in, but payment checkout could not start: ${paymentError instanceof Error ? paymentError.message : "Please continue from your dashboard."}`);
          return;
        }
      }
      await navigate({ to: "/dashboard" });
    } catch (error) {
      const text = error instanceof Error ? error.message : "Unable to log in. Please try again.";
      setMessage(text.toLowerCase().includes("email not confirmed") || text.toLowerCase().includes("email_not_confirmed")
        ? "Email confirmation is still enabled in Supabase. The administrator must turn off Authentication → Sign In / Providers → Email → Confirm email. Then log in using your email and password."
        : text);
    }
    finally { setLoading(false); }
  }
  return <SiteLayout><section className="mx-auto max-w-md px-4 py-14 sm:px-6 md:py-20"><div className="rounded-2xl border border-border bg-white p-7 shadow-sm sm:p-9"><div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-orange-100 text-primary"><LockKeyhole className="size-6"/></div><h1 className="mt-5 text-center text-2xl font-extrabold text-brand-navy">Student login</h1><p className="mt-2 text-center text-sm text-muted-foreground">Sign in to view your internship dashboard.</p><form onSubmit={handleSubmit} className="mt-7 space-y-4"><div className="space-y-2"><Label htmlFor="email">Email address</Label><Input id="email" type="email" autoComplete="email" required value={email} onChange={(e)=>setEmail(e.target.value)} placeholder="name@example.com"/></div><div className="space-y-2"><Label htmlFor="password">Password</Label><Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e)=>setPassword(e.target.value)} placeholder="Your password"/></div><div className="text-right"><Link to="/forgot-password" className="text-sm font-semibold text-primary hover:underline">Forgot password?</Link></div>{message && <div role="alert" className={`rounded-lg p-3 text-sm ${signedIn ? "bg-amber-50 text-amber-900" : "bg-red-50 text-red-700"}`}>{message}</div>}{signedIn ? <Button asChild className="w-full"><Link to="/dashboard">Continue to student dashboard <ArrowRight/></Link></Button> : <Button className="w-full" disabled={loading} type="submit">{loading ? "Signing in..." : "Login"} <ArrowRight/></Button>}</form><p className="mt-6 text-center text-sm text-muted-foreground">New student? <Link to="/register" className="font-semibold text-primary hover:underline">Apply now</Link></p></div></section></SiteLayout>;
}
