import Link from "next/link";
import { ArrowUpRight, Mail, MessageCircle, Phone } from "lucide-react";
import type { ReactNode } from "react";
import { formatPhone, whatsappNumber } from "@/lib/phone";
import type { Inquiry } from "@/modules/custom-orders/types";
import { PREFERRED_CONTACT_LABELS } from "@/components/custom-orders/format";
import { Button } from "@/components/ui/button";

type Contact = Inquiry["contact"];
type Way = Contact["preferredContact"];

/**
 * The customer's details with phone, WhatsApp and email one tap away. Their preferred way of
 * being contacted comes first and is the filled button.
 */
export function CustomerContact({ contact, reference, userId, canOpenCustomer }: { contact: Contact; reference: string; userId: string | null; canOpenCustomer: boolean }) {
  const firstName = contact.name.trim().split(/\s+/)[0] ?? contact.name;
  const greeting = encodeURIComponent(`Hello ${firstName}, this is Jhoko Cakes about your custom cake request ${reference}.`);
  const subject = encodeURIComponent(`Your custom cake request ${reference}`);

  const links: Record<Way, { label: string; href: string; icon: ReactNode; external?: boolean }> = {
    whatsapp: { label: "WhatsApp", href: `https://wa.me/${whatsappNumber(contact.phone)}?text=${greeting}`, icon: <MessageCircle aria-hidden="true" />, external: true },
    phone: { label: "Call", href: `tel:${contact.phone}`, icon: <Phone aria-hidden="true" /> },
    email: { label: "Email", href: `mailto:${contact.email}?subject=${subject}`, icon: <Mail aria-hidden="true" /> },
  };
  const order: Way[] = [contact.preferredContact, ...(["whatsapp", "phone", "email"] as const).filter((way) => way !== contact.preferredContact)];

  return (
    <div className="grid min-w-0 gap-4">
      <div className="grid min-w-0 gap-1 text-sm">
        <p className="font-semibold break-anywhere text-espresso">{contact.name}</p>
        <a href={`mailto:${contact.email}`} className="w-fit max-w-full break-anywhere text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso">
          {contact.email}
        </a>
        <a href={`tel:${contact.phone}`} className="w-fit max-w-full text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso">
          {formatPhone(contact.phone)}
        </a>
        <p className="text-muted">Prefers {contact.preferredContact === "whatsapp" ? "WhatsApp" : PREFERRED_CONTACT_LABELS[contact.preferredContact].toLowerCase()}</p>
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        {order.map((way, index) => {
          const link = links[way];
          return (
            <Button key={way} asChild variant={index === 0 ? "primary" : "secondary"} fullWidth>
              <a href={link.href} {...(link.external ? { target: "_blank", rel: "noopener noreferrer" } : {})} aria-label={way === "phone" ? `Call ${formatPhone(contact.phone)}` : way === "email" ? `Email ${contact.email}` : `WhatsApp ${formatPhone(contact.phone)}`}>
                {link.icon}
                {link.label}
              </a>
            </Button>
          );
        })}
      </div>

      <div className="border-t border-line pt-3 text-sm">
        {userId ? (
          <>
            <p className="text-cocoa">Sent while signed in to their account.</p>
            {canOpenCustomer ? (
              <Link href={`/admin/customers/${userId}`} className="inline-flex min-h-11 items-center gap-1 font-medium text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso">
                Open customer
                <ArrowUpRight aria-hidden="true" className="size-4" />
              </Link>
            ) : null}
          </>
        ) : (
          <p className="text-cocoa">Sent as a guest: they reply through the private link in their emails.</p>
        )}
      </div>
    </div>
  );
}
