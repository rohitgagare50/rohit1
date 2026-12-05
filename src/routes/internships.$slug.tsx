import { ArrowLeft, ArrowRight, BookOpenCheck, CheckCircle2, Clock3 } from "lucide-react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { SiteLayout } from "@/components/site-layout";
import { INTERNSHIP_PACKAGES, formatRupees } from "@/lib/internship-catalog";
import { useDomains } from "@/hooks/use-domains";
import { usePricing } from "@/hooks/use-pricing";

export const Route = createFileRoute("/internships/$slug")({
  validateSearch: (search: Record<string, unknown>) => ({ from: typeof search.from === "string" ? search.from : undefined }),
  head: ({ params }) => {
    const domain = params.slug.replaceAll("-", " ");
    return { meta: [
      { title: domain ? `${domain} Internship | Inskillo Technologies` : "Internship | Inskillo Technologies" },
      { name: "description", content: domain ? `Explore the ${domain} internship at Inskillo Technologies.` : "Explore Inskillo internship domains." },
    ] };
  },
  component: InternshipDetailPage,
});

function InternshipDetailPage() {
  const { slug } = Route.useParams();
  const domains = useDomains();
  const packages = usePricing();
  const domain = domains.find((item) => item.slug === slug);
  if (!domain) return <SiteLayout><section className="mx-auto max-w-3xl px-4 py-16"><h1 className="text-2xl font-bold">Internship not found</h1><Button asChild className="mt-5"><Link to="/internships">Browse internships</Link></Button></section></SiteLayout>;
  return <SiteLayout><section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 md:py-16">
    <Button asChild variant="ghost" className="px-0"><Link to="/internships"><ArrowLeft /> All internships</Link></Button>
    <div className="mt-7 overflow-hidden rounded-3xl bg-[#172b49] p-7 text-white sm:p-10"><p className="text-sm font-semibold text-orange-300">Inskillo internship programme</p><h1 className="mt-3 text-4xl font-extrabold">{domain.name}</h1><p className="mt-4 max-w-2xl leading-7 text-slate-200">Build practical skills in {domain.name}. Choose your preferred duration and work through domain-specific tasks with progress tracking in your student dashboard.</p><Button asChild size="lg" className="mt-7 bg-orange-500 text-white hover:bg-orange-600"><Link to="/register" search={{ domain: domain.slug }}>Enroll in {domain.name} <ArrowRight /></Link></Button></div>
    <div className="mt-9 grid gap-4 md:grid-cols-3"><div className="rounded-xl border border-border bg-white p-5"><BookOpenCheck className="size-6 text-primary"/><h2 className="mt-3 font-bold text-brand-navy">Practical tasks</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">Download your assigned task brief and submit your work online.</p></div><div className="rounded-xl border border-border bg-white p-5"><Clock3 className="size-6 text-primary"/><h2 className="mt-3 font-bold text-brand-navy">Flexible duration</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">Choose a 1, 2 or 3-month internship package.</p></div><div className="rounded-xl border border-border bg-white p-5"><CheckCircle2 className="size-6 text-primary"/><h2 className="mt-3 font-bold text-brand-navy">Track progress</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">View task reviews and document status from your account.</p></div></div>
    <div className="mt-10"><h2 className="text-2xl font-bold text-brand-navy">Choose your duration</h2><div className="mt-4 grid gap-4 md:grid-cols-3">{packages.map((item) => <div key={item.months} className="rounded-xl border border-border bg-white p-5"><p className="text-sm text-muted-foreground">{item.months} month{item.months > 1 ? "s" : ""}</p><p className="mt-2 text-3xl font-extrabold text-brand-navy">{formatRupees(item.priceInr)}</p><Button asChild className="mt-5 w-full"><Link to="/register" search={{ domain: domain.slug }}>Enroll now</Link></Button></div>)}</div></div>
  </section></SiteLayout>;
}
