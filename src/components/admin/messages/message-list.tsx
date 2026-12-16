import { Inbox, Mail, MessageCircle, Phone } from "lucide-react";
import { formatInstant, formatRelative } from "@/lib/dates";
import { formatPhone, whatsappNumber } from "@/lib/phone";
import type { ContactMessage } from "@/modules/content/types";
import { MessageStatusActions } from "@/components/admin/messages/message-status-actions";
import { EmptyState } from "@/components/data/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const STATUS_BADGES: Record<ContactMessage["status"], { label: string; tone: "champagne" | "neutral" | "dark" }> = {
  new: { label: "New", tone: "champagne" },
  read: { label: "Read", tone: "neutral" },
  archived: { label: "Archived", tone: "dark" },
};

function replyHref(message: ContactMessage): string {
  const firstName = message.name.trim().split(/\s+/)[0] ?? "";
  const subject = message.subject ? `Re: ${message.subject}` : "Your message to Jhoko Cakes";
  return `mailto:${message.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`Hello ${firstName},\n\n`)}`;
}

/** Contact form messages, newest first, each with ways to reply and to file it. */
export function MessageList({ messages, filtered }: { messages: readonly ContactMessage[]; filtered: boolean }) {
  if (messages.length === 0) {
    return (
      <EmptyState
        icon={<Inbox />}
        title={filtered ? "No messages match" : "Nothing here"}
        description={filtered ? "Try another view or clear the search." : "Messages sent through the contact page arrive here, and the team is emailed about each one."}
      />
    );
  }

  return (
    <ul aria-label="Contact messages" className="grid min-w-0 gap-4">
      {messages.map((message) => {
        const badge = STATUS_BADGES[message.status];
        const headingId = `message-${message.id}`;
        return (
          <li key={message.id} className="min-w-0">
            <article aria-labelledby={headingId} className={message.status === "new" ? "min-w-0 rounded-panel border border-champagne bg-white p-4 sm:p-6" : "min-w-0 rounded-panel border border-line bg-white p-4 sm:p-6"}>
              <header className="flex min-w-0 flex-wrap items-start justify-between gap-x-4 gap-y-2">
                <div className="min-w-0 flex-1 basis-48">
                  <h2 id={headingId} className="text-title break-anywhere">
                    {message.subject || `Message from ${message.name}`}
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    <time dateTime={new Date(message.createdAt).toISOString()}>{formatInstant(message.createdAt)}</time> ({formatRelative(message.createdAt)})
                  </p>
                </div>
                <Badge tone={badge.tone} size="sm">
                  {badge.label}
                </Badge>
              </header>

              <dl className="mt-3 grid min-w-0 gap-1 text-sm 2xs:grid-cols-[auto_minmax(0,1fr)] 2xs:gap-x-3">
                <dt className="text-muted">From</dt>
                <dd className="min-w-0 break-anywhere text-espresso">{message.name}</dd>
                <dt className="text-muted">Email</dt>
                <dd className="min-w-0 break-anywhere text-espresso">{message.email}</dd>
                {message.phone ? (
                  <>
                    <dt className="text-muted">Phone</dt>
                    <dd className="min-w-0 text-espresso">{formatPhone(message.phone)}</dd>
                  </>
                ) : null}
              </dl>

              <p className="mt-4 rounded-control bg-ivory px-4 py-3 text-[0.9375rem] leading-relaxed break-words whitespace-pre-line text-espresso">{message.message}</p>

              <div className="mt-4 flex min-w-0 flex-col gap-2 2xs:flex-row 2xs:flex-wrap">
                <Button asChild variant="secondary">
                  <a href={replyHref(message)} aria-label={`Reply by email to ${message.name}`}>
                    <Mail aria-hidden="true" />
                    Reply by email
                  </a>
                </Button>
                {message.phone ? (
                  <>
                    <Button asChild variant="secondary">
                      <a href={`tel:${message.phone}`} aria-label={`Call ${message.name} on ${formatPhone(message.phone)}`}>
                        <Phone aria-hidden="true" />
                        Call
                      </a>
                    </Button>
                    <Button asChild variant="secondary">
                      <a href={`https://wa.me/${whatsappNumber(message.phone)}`} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${message.name}`}>
                        <MessageCircle aria-hidden="true" />
                        WhatsApp
                      </a>
                    </Button>
                  </>
                ) : null}
                <div className="flex min-w-0 flex-col gap-2 2xs:ml-auto 2xs:flex-row 2xs:flex-wrap">
                  <MessageStatusActions id={message.id} status={message.status} from={message.name} />
                </div>
              </div>
            </article>
          </li>
        );
      })}
    </ul>
  );
}
