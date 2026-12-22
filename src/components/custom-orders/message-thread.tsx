import { formatInstant } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { InquiryMessage } from "@/modules/custom-orders/types";

/**
 * The conversation on a custom order request, oldest first. The viewer's own side sits on the
 * right; notes the system adds (request received, quotation sent) sit in the middle.
 *
 * Shown on the storefront (dark) and in the dashboard (light): `tone="noir"` uses the dark
 * storefront's colours, without it the older names that read on the light dashboard.
 */
export function MessageThread({ messages, viewer, customerName, tone }: { messages: readonly InquiryMessage[]; viewer: "customer" | "staff"; customerName: string; tone?: "noir" }) {
  const noir = tone === "noir";
  const quiet = noir ? "text-fg-60" : "text-muted";
  if (messages.length === 0) return <p className={noir ? "text-fg-60" : "text-sm text-muted"}>No messages yet.</p>;

  return (
    <ol aria-label="Messages" className="flex min-w-0 flex-col gap-4">
      {messages.map((message) => {
        const time = (
          <time dateTime={new Date(message.createdAt).toISOString()} className="whitespace-nowrap">
            {formatInstant(message.createdAt)}
          </time>
        );

        if (message.from === "system") {
          return (
            <li key={message.id} className="flex min-w-0 justify-center">
              <p className={cn("max-w-full px-3.5 py-2 text-center text-sm break-anywhere", noir ? "rounded-2xl border border-hair-10 bg-noir-tile text-fg-80" : "rounded-control bg-ivory-deep text-cocoa")}>
                {message.body} <span className={quiet}>· {time}</span>
              </p>
            </li>
          );
        }

        const own = message.from === viewer;
        const author = message.from === "customer" ? (viewer === "customer" ? "You" : customerName) : viewer === "staff" ? message.authorName : `${message.authorName}, Jhoko Cakes`;
        return (
          <li key={message.id} className={cn("flex min-w-0", own ? "justify-end" : "justify-start")}>
            <div className={cn(
                "max-w-[88%] min-w-0 rounded-panel border px-4 py-3 sm:max-w-[75%]",
                noir ? (own ? "border-hair-gold-soft bg-noir-tile text-fg" : "border-hair-10 bg-noir-sunken text-fg") : own ? "border-transparent bg-blush text-espresso" : "border-line bg-white text-espresso",
              )}>
              <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                <span className="font-semibold break-anywhere">{author}</span>
                <span className={quiet}>{time}</span>
              </p>
              <p className={cn("mt-1.5 break-words whitespace-pre-line", noir ? "leading-[1.6] text-fg-80" : "text-[0.9375rem] leading-relaxed")}>{message.body}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
