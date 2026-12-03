import { formatInstant } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { InquiryMessage } from "@/modules/custom-orders/types";

/**
 * The conversation on a custom order request, oldest first. The viewer's own side sits on the
 * right; notes the system adds (request received, quotation sent) sit in the middle.
 */
export function MessageThread({ messages, viewer, customerName }: { messages: readonly InquiryMessage[]; viewer: "customer" | "staff"; customerName: string }) {
  if (messages.length === 0) return <p className="text-sm text-muted">No messages yet.</p>;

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
              <p className="max-w-full rounded-control bg-ivory-deep px-3 py-1.5 text-center text-xs text-cocoa break-anywhere">
                {message.body} <span className="text-muted">· {time}</span>
              </p>
            </li>
          );
        }

        const own = message.from === viewer;
        const author = message.from === "customer" ? (viewer === "customer" ? "You" : customerName) : viewer === "staff" ? message.authorName : `${message.authorName}, Jhoko Cakes`;
        return (
          <li key={message.id} className={cn("flex min-w-0", own ? "justify-end" : "justify-start")}>
            <div className={cn("min-w-0 max-w-[88%] rounded-panel px-4 py-3 sm:max-w-[75%]", own ? "bg-blush text-espresso" : "border border-line bg-white text-espresso")}>
              <p className="flex flex-wrap items-baseline gap-x-2 text-xs">
                <span className="font-semibold break-anywhere">{author}</span>
                <span className="text-muted">{time}</span>
              </p>
              <p className="mt-1.5 text-[0.9375rem] leading-relaxed whitespace-pre-line break-words">{message.body}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
