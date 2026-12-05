import { MessageCircle, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HELPLINE_DISPLAY, HELPLINE_TEL, HELPLINE_WHATSAPP_URL } from "@/lib/contact";

type HelplineBoxProps = { className?: string; compact?: boolean };

export function HelplineBox({ className = "", compact = false }: HelplineBoxProps) {
  return (
    <div className={`overflow-hidden rounded-lg border border-helpline-deep/45 bg-helpline text-helpline-foreground shadow-sm ${className}`}>
      <div className={`flex flex-col ${compact ? "gap-3 p-4 sm:flex-row sm:items-center sm:justify-between" : "gap-6 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7"}`}>
        <div className="flex items-start gap-4">
          <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full bg-helpline-foreground/15 ring-1 ring-helpline-foreground/35 ${compact ? "size-10" : "size-12"}`}>
            <Phone className={compact ? "size-5" : "size-6"} />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase text-helpline-foreground/85">Helpline</p>
            <a href={`tel:${HELPLINE_TEL}`} className={`mt-1 block font-bold leading-tight transition-opacity hover:opacity-90 ${compact ? "text-lg" : "text-2xl sm:text-3xl"}`}>
              {HELPLINE_DISPLAY}
            </a>
            {!compact && <p className="mt-1.5 text-sm leading-6 text-helpline-foreground/90">Call or message us for internship, payment, and document help.</p>}
          </div>
        </div>
        <div className={`flex flex-wrap gap-2 ${compact ? "sm:shrink-0" : "gap-3"}`}>
          <Button asChild size={compact ? "sm" : "default"} className="bg-helpline-foreground text-helpline-deep hover:bg-helpline-foreground/90">
            <a href={`tel:${HELPLINE_TEL}`}><Phone className="size-4" aria-hidden="true" /> Call now</a>
          </Button>
          <Button asChild size={compact ? "sm" : "default"} variant="outline" className="border-helpline-foreground/50 bg-transparent text-helpline-foreground hover:bg-helpline-foreground/15 hover:text-helpline-foreground">
            <a href={HELPLINE_WHATSAPP_URL} target="_blank" rel="noopener noreferrer"><MessageCircle className="size-4" aria-hidden="true" /> WhatsApp</a>
          </Button>
        </div>
      </div>
    </div>
  );
}
