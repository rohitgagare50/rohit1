import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BookOpenCheck, MessageSquareText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HelplineBox } from "@/components/helpline-box";
import { SiteLayout } from "@/components/site-layout";

export const Route = createFileRoute("/contact")({
  head: () => ({ meta: [
    { title: "Contact | Inskillo Technologies" },
    { name: "description", content: "Get help with Inskillo Technologies internships and your student application." },
    { property: "og:title", content: "Contact | Inskillo Technologies" },
    { property: "og:description", content: "Get help with your Inskillo internship application." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: ContactPage,
});

function ContactPage() {
  return (
    <SiteLayout>
      <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6 md:py-20">
        <p className="text-sm font-semibold text-primary">Contact</p>
        <h1 className="mt-2 text-4xl font-bold text-brand-navy">How can we help?</h1>
        <p className="mt-4 max-w-2xl leading-7 text-muted-foreground">Call or message our team for help with internships, payments, and documents.</p>
        <div className="mt-8"><HelplineBox /></div>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild><Link to="/internships"><MessageSquareText /> Browse internships <ArrowRight /></Link></Button>
          <Button asChild variant="outline"><Link to="/about"><BookOpenCheck /> About Inskillo</Link></Button>
        </div>
      </section>
    </SiteLayout>
  );
}