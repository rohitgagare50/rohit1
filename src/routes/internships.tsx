import { ArrowRight, BriefcaseBusiness } from "lucide-react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { SiteLayout } from "@/components/site-layout";
import { useDomains } from "@/hooks/use-domains";

export const Route = createFileRoute("/internships")({
  head: () => ({ meta: [
    { title: "Internship Domains | Inskillo Technologies" },
    { name: "description", content: "Browse all 16 Inskillo internship domains and choose your area of focus." },
  ] }),
  component: InternshipsPage,
});

function InternshipsPage() {
  const domains = useDomains();
  return <SiteLayout><section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 md:py-16">
    <p className="text-sm font-semibold text-primary">Find your focus</p><h1 className="mt-2 text-4xl font-bold text-brand-navy">Internship domains</h1>
    <p className="mt-3 max-w-2xl text-muted-foreground">Choose an area, view the programme and apply using one simple registration form.</p>
    <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{domains.map((domain, index) => <article key={domain.slug} className="flex min-h-44 flex-col justify-between rounded-2xl border border-border bg-white p-5 transition hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-md"><div><div className="flex size-10 items-center justify-center rounded-xl bg-orange-50 text-sm font-extrabold text-primary">{String(index + 1).padStart(2, "0")}</div><h2 className="mt-4 font-bold text-brand-navy">{domain.name}</h2><p className="mt-2 text-sm text-muted-foreground">Practical tasks and guided learning.</p></div><Button asChild variant="link" className="mt-4 justify-start px-0"><Link to="/internships/$slug" params={{ slug: domain.slug }}>View details <ArrowRight /></Link></Button></article>)}</div>
    <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl bg-[#172b49] p-6 text-white sm:flex-row sm:items-center"><div><h2 className="text-xl font-bold">Ready to begin?</h2><p className="mt-1 text-sm text-slate-200">Complete one application form and create your student account.</p></div><Button asChild className="bg-orange-500 text-white hover:bg-orange-600"><Link to="/register">Apply now <BriefcaseBusiness /></Link></Button></div>
  </section></SiteLayout>;
}
