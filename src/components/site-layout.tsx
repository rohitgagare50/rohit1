import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, LogIn, Menu, UserPlus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { HelplineBox } from "@/components/helpline-box";

const navItems = [
  { label: "Home", to: "/" as const },
  { label: "Internships", to: "/internships" as const },
  { label: "About Us", to: "/about" as const },
  { label: "Contact", to: "/contact" as const },
];

export function SiteLayout({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" aria-label="Inskillo Technologies home" className="shrink-0">
            <img src="/assets/inskillo-logo.png" alt="Inskillo Technologies" className="h-11 w-auto max-w-[190px] object-contain" />
          </Link>
          <nav aria-label="Main navigation" className="hidden items-center gap-6 text-sm font-semibold text-slate-600 md:flex">
            {navItems.map((item) => (
              <Link key={item.to} to={item.to} className="py-2 transition-colors hover:text-primary">{item.label}</Link>
            ))}
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            <Button asChild size="sm" variant="ghost"><Link to="/login"><LogIn className="size-4" /> Login</Link></Button>
            <Button asChild size="sm"><Link to="/register">Apply Now <ArrowRight className="size-4" /></Link></Button>
          </div>
          <button type="button" aria-label="Toggle menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((value) => !value)} className="inline-flex size-10 items-center justify-center rounded-md border border-border text-brand-navy md:hidden">
            <Menu className="size-5" />
          </button>
        </div>
        {menuOpen && <div className="border-t border-border bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3 text-sm font-semibold">
            {navItems.map((item) => <Link key={item.to} to={item.to} onClick={() => setMenuOpen(false)}>{item.label}</Link>)}
            <div className="flex gap-2 pt-2">
              <Button asChild variant="outline" className="flex-1"><Link to="/login"><LogIn className="size-4" /> Login</Link></Button>
              <Button asChild className="flex-1"><Link to="/register"><UserPlus className="size-4" /> Register</Link></Button>
            </div>
          </div>
        </div>}
      </header>
      <main>{children}</main>
      <footer className="border-t border-border bg-slate-50">
        <div className="mx-auto grid max-w-7xl gap-7 px-4 py-9 sm:px-6 md:grid-cols-[1.2fr_1fr_1fr]">
          <div>
            <img src="/assets/inskillo-logo.png" alt="Inskillo Technologies" className="h-12 w-auto max-w-[190px] object-contain" />
            <p className="mt-3 max-w-sm text-sm leading-6 text-muted-foreground">Learn · Build · Intern · Grow. Explore practical internship programmes across technology, design, data and business.</p>
          </div>
          <div>
            <p className="font-semibold text-brand-navy">Explore</p>
            <div className="mt-3 flex flex-col gap-2 text-sm text-muted-foreground">
              <Link to="/internships">All internships</Link><Link to="/about">About us</Link><Link to="/contact">Contact</Link>
            </div>
          </div>
          <div>
            <p className="font-semibold text-brand-navy">Student account</p>
            <div className="mt-3 flex flex-col gap-2 text-sm text-muted-foreground">
              <Link to="/register">Apply for internship</Link><Link to="/login">Student login</Link><Link to="/forgot-password">Forgot password</Link>
            </div>
          </div>
        </div>
        <div className="mx-auto max-w-7xl px-4 pb-8 sm:px-6">
          <HelplineBox compact className="max-w-3xl" />
          <p className="mt-5 text-xs text-muted-foreground">© {new Date().getFullYear()} Inskillo Technologies. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
