import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BookOpenCheck, BriefcaseBusiness, ChartNoAxesCombined } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteLayout } from "@/components/site-layout";

export const Route = createFileRoute("/about")({
  head: () => ({ meta: [
    { title: "About Inskillo Technologies" },
    { name: "description", content: "Learn about Inskillo Technologies and its student internship programme." },
    { property: "og:title", content: "About Inskillo Technologies" },
    { property: "og:description", content: "Learn, build, intern, and grow with Inskillo Technologies." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: AboutPage,
});

function AboutPage() {
  return <SiteLayout><section className="mx-auto max-w-5xl px-4 py-14 sm:px-6 md:py-20"><p className="text-sm font-semibold text-primary">About us</p><h1 className="mt-2 max-w-3xl text-4xl font-bold text-brand-navy">Learn. Build. Intern. Grow.</h1><p className="mt-5 max-w-3xl text-lg leading-8 text-muted-foreground">Inskillo Technologies helps students explore practical internship opportunities across technology, design, data, and business domains.</p><div className="mt-10 grid gap-5 md:grid-cols-3">{[[BookOpenCheck,"Learn","Choose an area that matches your interests."],[BriefcaseBusiness,"Build","Work through tasks assigned for your internship."],[ChartNoAxesCombined,"Grow","Follow your progress and document status in one place."]].map(([Icon,title,description])=>{const ItemIcon=Icon as typeof BookOpenCheck;return <div key={String(title)} className="border-t-2 border-primary pt-5"><ItemIcon className="text-primary" aria-hidden="true"/><h2 className="mt-3 font-semibold text-brand-navy">{String(title)}</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">{String(description)}</p></div>})}</div><Button asChild className="mt-10"><Link to="/internships">Explore internships <ArrowRight /></Link></Button></section></SiteLayout>;
}