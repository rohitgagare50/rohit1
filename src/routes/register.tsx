import { useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, BadgeCheck, CreditCard, LockKeyhole, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SiteLayout } from "@/components/site-layout";
import { INTERNSHIP_PACKAGES, formatRupees } from "@/lib/internship-catalog";
import { useDomains } from "@/hooks/use-domains";
import { usePricing } from "@/hooks/use-pricing";
import { supabase } from "@/integrations/supabase/client";
import { beginEnrollmentPayment } from "@/lib/enrollment-payment";

export const Route = createFileRoute("/register")({
  validateSearch: (search: Record<string, unknown>) => ({ domain: typeof search.domain === "string" ? search.domain : undefined }),
  head: () => ({ meta: [{ title: "Apply for Internship | Inskillo Technologies" }, { name: "description", content: "Register for an Inskillo internship." }] }),
  component: RegisterPage,
});

type FormData = { full_name: string; age: string; mobile: string; email: string; college_name: string; course: string; domain_slug: string; months: string; password: string; confirm_password: string };
const blankForm: FormData = { full_name: "", age: "", mobile: "", email: "", college_name: "", course: "", domain_slug: "", months: "1", password: "", confirm_password: "" };

function RegisterPage() {
  const { domain: preselectedDomain } = Route.useSearch();
  const domains = useDomains();
  const packages = usePricing();
  const [form, setForm] = useState<FormData>({ ...blankForm, domain_slug: preselectedDomain ?? "" });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const selectedPackage = packages.find((p) => p.months === Number(form.months)) ?? packages[0] ?? INTERNSHIP_PACKAGES[0];

  function update<K extends keyof FormData>(key: K, value: FormData[K]) { setForm((current) => ({ ...current, [key]: value })); }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage("");
    if (!form.domain_slug) { setMessage("Please select an internship domain."); return; }
    if (form.password.length < 8) { setMessage("Password must be at least 8 characters."); return; }
    if (form.password !== form.confirm_password) { setMessage("Passwords do not match."); return; }
    if (!/^[6-9]\d{9}$/.test(form.mobile)) { setMessage("Enter a valid 10-digit Indian mobile number."); return; }
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: form.email.trim().toLowerCase(), password: form.password,
        options: { data: { full_name: form.full_name.trim(), age: Number(form.age), mobile: form.mobile, college_name: form.college_name.trim(), course: form.course.trim(), selected_domain_slug: form.domain_slug, selected_duration_months: Number(form.months) } },
      });
      if (error) throw error;
      if (!data.user) throw new Error("Account creation did not complete. Please try again.");
      if (!data.session) {
        throw new Error("Email confirmation is still enabled on the Inskillo backend. Please ask the administrator to turn off Supabase Authentication → Sign In / Providers → Email → Confirm email. No verification email is required for this portal.");
      }
      await beginEnrollmentPayment({
        domainSlug: form.domain_slug,
        months: Number(form.months),
        profile: { full_name: form.full_name.trim(), age: Number(form.age), mobile: form.mobile, email: form.email.trim().toLowerCase(), college_name: form.college_name.trim(), course: form.course.trim() },
      });
    } catch (error) {
      const text = error instanceof Error ? error.message : "Something went wrong. Please try again.";
      const normalized = text.toLowerCase();
      if (normalized.includes("email rate limit exceeded") || normalized.includes("over_email_send_rate_limit")) {
        setMessage("Supabase email confirmation is still enabled and has reached its email limit. The administrator must turn off Authentication → Sign In / Providers → Email → Confirm email. Then register again; no verification email will be sent.");
      } else {
        setMessage(text.includes("already registered") || text.includes("already been registered") ? "This email already has an account. Please log in and continue." : text);
      }
    } finally { setLoading(false); }
  }

  return <SiteLayout><section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 md:py-14">
    <Button asChild variant="ghost" className="px-0"><Link to="/internships"><ArrowLeft /> Back to internships</Link></Button>
    <div className="mt-5 grid overflow-hidden rounded-3xl border border-border bg-white shadow-sm md:grid-cols-[.8fr_1.2fr]">
      <aside className="bg-[#172b49] p-7 text-white sm:p-9"><div className="flex size-12 items-center justify-center rounded-2xl bg-orange-500"><UserPlus className="size-6" /></div><p className="mt-7 text-sm font-semibold text-orange-300">START YOUR JOURNEY</p><h1 className="mt-2 text-3xl font-extrabold">Apply for an internship</h1><p className="mt-4 text-sm leading-6 text-slate-200">Create your student account, select your domain and duration, and continue to secure payment. No email verification is required. No email verification is required.</p><div className="mt-8 space-y-4 text-sm text-slate-100"><div className="flex gap-3"><BadgeCheck className="size-5 shrink-0 text-orange-400" /> One simple application form</div><div className="flex gap-3"><CreditCard className="size-5 shrink-0 text-orange-400" /> Secure Cashfree checkout</div><div className="flex gap-3"><LockKeyhole className="size-5 shrink-0 text-orange-400" /> Personal student dashboard</div></div><div className="mt-9 rounded-xl border border-white/15 bg-white/10 p-4"><p className="text-xs text-slate-300">Selected package</p><p className="mt-1 text-2xl font-bold text-orange-300">{formatRupees(selectedPackage?.priceInr ?? 199)}</p><p className="text-sm text-slate-200">{form.months} month{Number(form.months) > 1 ? "s" : ""}</p></div></aside>
      <div className="p-6 sm:p-9"><div className="mb-6 flex items-center justify-between gap-3"><div><h2 className="text-xl font-bold text-brand-navy">Student registration</h2><p className="mt-1 text-sm text-muted-foreground">All fields are required.</p></div><span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700">₹{selectedPackage?.priceInr ?? 199}</span></div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="full_name">Full name</Label><Input id="full_name" required value={form.full_name} onChange={(e)=>update("full_name",e.target.value)} placeholder="Your full name" /></div><div className="space-y-2"><Label htmlFor="age">Age</Label><Input id="age" type="number" min="16" max="100" required value={form.age} onChange={(e)=>update("age",e.target.value)} placeholder="Your age" /></div><div className="space-y-2"><Label htmlFor="mobile">Mobile number</Label><Input id="mobile" inputMode="numeric" maxLength={10} required value={form.mobile} onChange={(e)=>update("mobile",e.target.value.replace(/\D/g, ""))} placeholder="10-digit mobile number" /></div><div className="space-y-2"><Label htmlFor="email">Email address</Label><Input id="email" type="email" required value={form.email} onChange={(e)=>update("email",e.target.value)} placeholder="name@example.com" /></div><div className="space-y-2"><Label htmlFor="college_name">College name</Label><Input id="college_name" required value={form.college_name} onChange={(e)=>update("college_name",e.target.value)} placeholder="College / institute" /></div><div className="space-y-2"><Label htmlFor="course">Course / branch</Label><Input id="course" required value={form.course} onChange={(e)=>update("course",e.target.value)} placeholder="BE Computer, BCA, etc." /></div></div>
          <div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="domain">Internship domain</Label><select id="domain" required value={form.domain_slug} onChange={(e)=>update("domain_slug",e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"><option value="">Select domain</option>{domains.map((d)=><option key={d.slug} value={d.slug}>{d.name}</option>)}</select></div><div className="space-y-2"><Label htmlFor="months">Duration</Label><select id="months" value={form.months} onChange={(e)=>update("months",e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">{packages.map((p)=><option key={p.months} value={p.months}>{p.months} month{p.months>1?"s":""} - {formatRupees(p.priceInr)}</option>)}</select></div></div>
          <div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="password">Create password</Label><Input id="password" type="password" minLength={8} autoComplete="new-password" required value={form.password} onChange={(e)=>update("password",e.target.value)} placeholder="At least 8 characters" /></div><div className="space-y-2"><Label htmlFor="confirm_password">Confirm password</Label><Input id="confirm_password" type="password" minLength={8} autoComplete="new-password" required value={form.confirm_password} onChange={(e)=>update("confirm_password",e.target.value)} placeholder="Re-enter password" /></div></div>
          <div className="rounded-xl bg-orange-50 p-4"><p className="text-sm font-semibold text-brand-navy">Document tracking</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Offer Letter, LOR and Internship Certificate are shown in your dashboard when issued by the admin.</p></div>
          {message && <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{message}</div>}
          <Button disabled={loading} type="submit" className="w-full">{loading ? "Creating account..." : `Create account & continue to payment · ${formatRupees(selectedPackage?.priceInr ?? 199)}`} <ArrowRight /></Button>
          <p className="text-center text-sm text-muted-foreground">Already registered? <Link to="/login" className="font-semibold text-primary hover:underline">Login</Link></p>
        </form>
      </div>
    </div>
  </section></SiteLayout>;
}
