import { Mail, MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { formatPhone, whatsappNumber } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { BakeryContact } from "@/modules/custom-orders";

/**
 * Ways to reach the bakery directly. While the business details are still the seeded samples
 * (`contact` is null) only the contact form is offered, so no sample number is ever shown.
 */
export function BakeryContactLinks({ contact, className }: { contact: BakeryContact | null; className?: string }) {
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
