import { ArrowRight, BadgeCheck, BookOpenCheck, Clock3, Code2, Database, Palette, ShieldCheck, Smartphone, Sparkles, TrendingUp, Users } from "lucide-react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { HelplineBox } from "@/components/helpline-box";
import { SiteLayout } from "@/components/site-layout";
import { INTERNSHIP_PACKAGES, TRACKED_DOCUMENTS, formatRupees } from "@/lib/internship-catalog";
import { useDomains } from "@/hooks/use-domains";
import { usePricing } from "@/hooks/use-pricing";

const featured = [
  { slug: "web-development", title: "Web Development", text: "Create responsive websites and practical web projects.", icon: Code2 },
  { slug: "python", title: "Python Development", text: "Build programming skills through hands-on exercises.", icon: Database },
  { slug: "artificial-intelligence", title: "Artificial Intelligence", text: "Explore applied AI concepts and useful tools.", icon: Sparkles },
  { slug: "ui-ux-design", title: "UI/UX Design", text: "Design clear, useful and user-friendly experiences.", icon: Palette },
];

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Inskillo Technologies | Build Skills. Gain Experience." },
    { name: "description", content: "Explore practical internships across 16 technology, design, data and business domains." },
  ] }),
  component: HomePage,
});

function HomePage() {
  const domains = useDomains();
  const packages = usePricing();
  return <SiteLayout>
    <section className="relative overflow-hidden bg-[#172b49] text-white">
      <div className="pointer-events-none absolute -right-24 -top-28 size-[28rem] rounded-full bg-orange-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 left-1/3 size-[26rem] rounded-full bg-sky-400/10 blur-3xl" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-5 py-16 sm:px-6 md:grid-cols-[1.1fr_.9fr] md:py-24">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-orange-200"><span className="size-2 rounded-full bg-orange-400" /> INSKILLO INTERNSHIP PROGRAMME</p>
          <h1 className="mt-6 max-w-2xl text-4xl font-extrabold leading-tight sm:text-5xl lg:text-6xl">Build skills.<br /><span className="text-orange-400">Gain experience.</span></h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-slate-200 sm:text-lg">Choose an internship domain, work on practical tasks and track your learning journey from one simple student dashboard.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="bg-orange-500 text-white hover:bg-orange-600"><Link to="/internships">Explore internships <ArrowRight className="size-4" /></Link></Button>
            <Button asChild size="lg" variant="outline" className="border-white/40 bg-white/5 text-white hover:bg-white/15 hover:text-white"><Link to="/register">Apply now</Link></Button>
          </div>
          <div className="mt-9 flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-200">
            <span className="inline-flex items-center gap-2"><BookOpenCheck className="size-4 text-orange-400" /> 16 internship domains</span>
            <span className="inline-flex items-center gap-2"><Clock3 className="size-4 text-orange-400" /> 1, 2 or 3 months</span>
            <span className="inline-flex items-center gap-2"><BadgeCheck className="size-4 text-orange-400" /> Progress tracking</span>
          </div>
        </div>
        <div className="mx-auto w-full max-w-md">
          <div className="rounded-3xl border border-white/15 bg-white/10 p-5 shadow-2xl backdrop-blur-sm sm:p-7">
            <div className="flex items-center justify-between"><div><p className="text-xs font-semibold uppercase tracking-widest text-orange-300">Your next step</p><h2 className="mt-2 text-2xl font-bold">Choose your path</h2></div><div className="rounded-2xl bg-orange-500 p-3"><TrendingUp className="size-7" /></div></div>
            <div className="mt-6 space-y-3">
              {["Select an internship domain", "Choose your duration", "Create your student account", "Pay securely and get started"].map((step, i) => <div key={step} className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#10213a]/70 p-3"><span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-orange-500 text-sm font-bold">{i + 1}</span><span className="text-sm font-medium text-slate-100">{step}</span></div>)}
            </div>
            <div className="mt-5 grid grid-cols-3 gap-2 text-center">
              {packages.map((item) => <div key={item.months} className="rounded-xl bg-white/10 p-3"><p className="text-xs text-slate-300">{item.months} month{item.months > 1 ? "s" : ""}</p><p className="mt-1 text-xl font-bold text-orange-300">{formatRupees(item.priceInr)}</p></div>)}
            </div>
          </div>
        </div>
      </div>
    </section>

    <section className="mx-auto max-w-7xl px-4 pt-7 sm:px-6"><HelplineBox compact /></section>

    <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 md:py-16">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-semibold text-primary">Get started</p><h2 className="mt-2 text-3xl font-bold text-brand-navy">Popular internships</h2><p className="mt-2 text-sm text-muted-foreground">Choose a domain and view its programme details.</p></div><Button asChild variant="outline"><Link to="/internships">Browse all 16 <ArrowRight /></Link></Button></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {featured.map((item) => { const Icon = item.icon; return <article key={item.slug} className="group rounded-2xl border border-border bg-white p-5 transition-all hover:-translate-y-1 hover:border-orange-300 hover:shadow-lg"><div className="flex size-12 items-center justify-center rounded-xl bg-orange-50 text-orange-600"><Icon className="size-6" /></div><p className="mt-5 text-xs font-bold uppercase tracking-wider text-primary">1, 2 or 3 months</p><h3 className="mt-2 text-lg font-bold text-brand-navy">{item.title}</h3><p className="mt-2 min-h-12 text-sm leading-6 text-muted-foreground">{item.text}</p><Button asChild size="sm" variant="link" className="mt-3 px-0"><Link to="/internships/$slug" params={{ slug: item.slug }}>View internship <ArrowRight /></Link></Button></article>; })}
      </div>
    </section>

    <section className="border-y border-border bg-orange-50/60">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 md:py-16">
        <div className="mb-8 text-center"><p className="text-sm font-semibold text-primary">Explore your options</p><h2 className="mt-2 text-3xl font-bold text-brand-navy">All internship domains</h2><p className="mt-2 text-sm text-muted-foreground">Technology, design, data and business programmes.</p></div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{domains.map((domain) => <Link key={domain.slug} to="/internships/$slug" params={{ slug: domain.slug }} className="flex items-center justify-between rounded-xl border border-orange-100 bg-white px-4 py-4 font-semibold text-brand-navy transition hover:border-orange-300 hover:shadow-sm"><span>{domain.name}</span><ArrowRight className="size-4 text-primary" /></Link>)}</div>
      </div>
    </section>

    <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 md:py-16">
      <div className="mb-8 text-center"><p className="text-sm font-semibold text-primary">Simple package options</p><h2 className="mt-2 text-3xl font-bold text-brand-navy">Choose your duration</h2><p className="mt-2 text-sm text-muted-foreground">One-time internship package pricing.</p></div>
      <div className="mx-auto grid max-w-4xl gap-4 md:grid-cols-3">{packages.map((item) => <div key={item.months} className={`rounded-2xl border bg-white p-6 ${item.months === 2 ? "border-orange-400 shadow-lg shadow-orange-100" : "border-border"}`}><p className="text-sm font-semibold text-muted-foreground">{item.months} month{item.months > 1 ? "s" : ""}</p><p className="mt-3 text-4xl font-extrabold text-brand-navy">{formatRupees(item.priceInr)}</p><p className="mt-2 text-sm text-muted-foreground">Internship access and task-based learning.</p><Button asChild className="mt-6 w-full"><Link to="/register">Choose package</Link></Button></div>)}</div>
    </section>

    <section className="border-y border-border bg-slate-50"><div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 md:py-16"><div className="mb-9 text-center"><p className="text-sm font-semibold text-primary">Your journey</p><h2 className="mt-2 text-3xl font-bold text-brand-navy">How it works</h2></div><div className="grid gap-6 md:grid-cols-4">{[["01","Choose","Select your internship domain and duration."],["02","Register","Fill one application form and create your login."],["03","Get started","Complete secure payment and access your dashboard."],["04","Track progress","Complete tasks and track your documents."]].map(([num,title,description])=><div key={num} className="rounded-xl border border-border bg-white p-5"><p className="text-sm font-extrabold text-primary">{num}</p><h3 className="mt-3 font-bold text-brand-navy">{title}</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p></div>)}</div></div></section>

    <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 md:py-16"><div className="grid gap-8 md:grid-cols-[.8fr_1.2fr] md:items-center"><div><p className="text-sm font-semibold text-primary">Student support</p><h2 className="mt-2 text-3xl font-bold text-brand-navy">Track your internship in one place</h2><p className="mt-3 leading-7 text-muted-foreground">After payment is verified, students can access their internship dashboard, assigned tasks, training resources and the status of their documents.</p><div className="mt-5 flex items-center gap-3 text-sm text-muted-foreground"><ShieldCheck className="size-5 text-primary" /> Secure student login and private documents</div><div className="mt-3 flex items-center gap-3 text-sm text-muted-foreground"><Users className="size-5 text-primary" /> Admin-reviewed submissions and documents</div><Button asChild className="mt-7"><Link to="/register">Apply for internship <ArrowRight /></Link></Button></div><div className="rounded-2xl border border-border bg-white p-6 shadow-sm"><p className="font-bold text-brand-navy">My documents</p><div className="mt-4 space-y-3">{TRACKED_DOCUMENTS.map((item, index)=><div key={item.key} className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3"><span className="font-medium text-brand-navy">{item.label}</span><span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-700">{index===0?"Offer stage":"Admin issued"}</span></div>)}</div><p className="mt-4 text-xs text-muted-foreground">Documents are made available only after an administrator issues them.</p></div></div></section>

    <section className="border-y border-border bg-orange-50/50"><div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 md:py-16"><h2 className="text-center text-3xl font-bold text-brand-navy">Frequently asked questions</h2><div className="mt-8 divide-y divide-orange-200">{[["Which internship domains are available?","There are 16 domains across technology, design, data and business."],["What are the internship fees?","1 month costs ₹199, 2 months costs ₹299 and 3 months costs ₹499."],["How do I receive my tasks?","After successful payment verification, assigned task PDFs appear in your student dashboard."],["Which documents are provided?","Offer Letter, LOR and Internship Certificate. Admin reviews and issues each document."],["Can I track my progress?","Yes. Your dashboard displays payment, internship, tasks and document progress."]].map(([q,a])=><details key={q} className="group py-4"><summary className="cursor-pointer list-none font-semibold text-brand-navy">{q}<span className="float-right text-primary">+</span></summary><p className="mt-3 text-sm leading-6 text-muted-foreground">{a}</p></details>)}</div></div></section>
  </SiteLayout>;
}
