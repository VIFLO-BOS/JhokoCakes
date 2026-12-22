import { Mail, MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { formatPhone, whatsappNumber } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { PillLink } from "@/components/noir/pill-button";
import { Button } from "@/components/ui/button";
import type { BakeryContact } from "@/modules/custom-orders";

/**
 * Ways to reach the bakery directly. While the business details are still the seeded samples
 * (`contact` is null) only the contact form is offered, so no sample number is ever shown.
 *
 * `tone="noir"` draws the storefront's quiet pills, for a page inside the dark design. Without it
 * the links are the older outlined buttons, which also read on a light page (the account pages
 * until they are rebuilt).
 */
export function BakeryContactLinks({ contact, tone, className }: { contact: BakeryContact | null; tone?: "noir"; className?: string }) {
  if (tone === "noir") {
    const classes = cn("flex min-w-0 flex-col gap-3 xs:flex-row xs:flex-wrap", className);
    if (!contact) {
      return (
        <div className={classes}>
          <PillLink href="/contact" variant="ghost">
            Contact us
          </PillLink>
        </div>
      );
    }
    return (
      <div className={classes}>
        {contact.whatsapp ? (
          <PillLink href={`https://wa.me/${whatsappNumber(contact.whatsapp)}`} target="_blank" rel="noopener noreferrer" variant="ghost">
            WhatsApp us
          </PillLink>
        ) : null}
        {contact.phone ? (
          <PillLink href={`tel:${contact.phone}`} variant="ghost">
            {`Call ${formatPhone(contact.phone)}`}
          </PillLink>
        ) : null}
        {contact.email ? (
          <PillLink href={`mailto:${contact.email}`} variant="ghost">
            Email us
          </PillLink>
        ) : null}
      </div>
    );
  }

  const classes = cn("flex min-w-0 flex-col gap-2 2xs:flex-row 2xs:flex-wrap", className);
  if (!contact) {
    return (
      <div className={classes}>
        <Button asChild variant="secondary">
          <Link href="/contact">Contact us</Link>
        </Button>
      </div>
    );
  }
  return (
    <div className={classes}>
      {contact.whatsapp ? (
        <Button asChild variant="secondary">
          <a href={`https://wa.me/${whatsappNumber(contact.whatsapp)}`} target="_blank" rel="noopener noreferrer">
            <MessageCircle aria-hidden="true" />
            WhatsApp us
          </a>
        </Button>
      ) : null}
      {contact.phone ? (
        <Button asChild variant="secondary">
          <a href={`tel:${contact.phone}`} aria-label={`Call ${formatPhone(contact.phone)}`}>
            <Phone aria-hidden="true" />
            Call {formatPhone(contact.phone)}
          </a>
        </Button>
      ) : null}
      {contact.email ? (
        <Button asChild variant="secondary">
          <a href={`mailto:${contact.email}`}>
            <Mail aria-hidden="true" />
            Email us
          </a>
        </Button>
      ) : null}
    </div>
  );
}
