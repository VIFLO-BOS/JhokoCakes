import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { formatInstant, formatRelative } from "@/lib/dates";
import { pluralise } from "@/lib/utils";
import { can } from "@/server/auth/permissions";
import { getCurrentUserFresh, requireStaff } from "@/server/auth/session";
import { EVENT_TYPE_LABELS, INQUIRY_TRANSITIONS, getStaffInquiryDetail } from "@/modules/custom-orders";
import { findInquiryId } from "@/modules/custom-orders/staff-queries";
import { getOrderForStaff } from "@/modules/orders";
import { ConvertedOrder } from "@/components/admin/custom-orders/converted-order";
import { CustomerContact } from "@/components/admin/custom-orders/customer-contact";
import { InquiryControls } from "@/components/admin/custom-orders/inquiry-controls";
import { InternalNoteForm } from "@/components/admin/custom-orders/internal-note-form";
import { QuotationSection } from "@/components/admin/custom-orders/quotation-section";
import { formatEventDate } from "@/components/custom-orders/format";
import { InquiryBrief } from "@/components/custom-orders/inquiry-brief";
import { InquiryPhotos } from "@/components/custom-orders/inquiry-photos";
import { MessageThread } from "@/components/custom-orders/message-thread";
import { ReplyBox } from "@/components/custom-orders/reply-box";
import { PageHeader } from "@/components/data/page-header";
import { StatusBadge } from "@/components/data/status-badge";
import { Badge } from "@/components/ui/badge";
import { Panel, PanelHeader } from "@/components/ui/card";

type Params = Promise<{ id: string }>;

/** One read per request, shared by the metadata and the page. Accepts the request's id or its JCR reference. */
const loadDetail = cache(async (idOrReference: string) => {
  const id = await findInquiryId(idOrReference);
  return id ? getStaffInquiryDetail(id) : null;
});

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const user = await getCurrentUserFresh();
  if (!can(user, "inquiry:read")) return { title: "Custom request" };
  const detail = await loadDetail(id);
  return { title: detail ? `Request ${detail.inquiry.reference}` : "Request not found" };
}

export default async function AdminCustomOrderPage({ params }: { params: Params }) {
  const { id } = await params;
  const user = await requireStaff("inquiry:read", `/admin/custom-orders/${encodeURIComponent(id)}`);
  const detail = await loadDetail(id);
  if (!detail) notFound();
  const { inquiry, images } = detail;
  // A reference in the address (JCR-…) settles on the request's own address.
  if (id !== inquiry.id) redirect(`/admin/custom-orders/${inquiry.id}`);

  const canManage = can(user, "inquiry:manage");
  const canQuote = can(user, "quotation:manage");
  const order = detail.orderId && can(user, "order:read") ? await getOrderForStaff(detail.orderId) : null;
  const staffReplies = inquiry.messages.filter((message) => message.from === "staff").length;
  const customerReplies = inquiry.messages.filter((message) => message.from === "customer").length;

  const customerPanel = (
    <Panel>
      <PanelHeader title="Customer" />
      <CustomerContact contact={inquiry.contact} reference={inquiry.reference} userId={inquiry.userId} canOpenCustomer={can(user, "customer:read")} />
    </Panel>
  );
  const orderPanel = detail.orderId ? <ConvertedOrder orderId={detail.orderId} order={order} /> : null;

  return (
    <div className="min-w-0">
      <PageHeader
        eyebrow="Custom request"
        title={inquiry.reference}
        description={`From ${inquiry.contact.name}, received ${formatInstant(inquiry.createdAt)} (${formatRelative(inquiry.createdAt)}).`}
        backHref="/admin/custom-orders"
        backLabel="All custom orders"
      />

      <div className="-mt-2 mb-6 flex min-w-0 flex-wrap gap-2 sm:mb-8">
        <StatusBadge kind="inquiry" status={inquiry.status} />
        <Badge tone="neutral">{EVENT_TYPE_LABELS[inquiry.eventType]}</Badge>
        <Badge tone="neutral" className="whitespace-normal">
          For {formatEventDate(inquiry.eventDate, inquiry.eventTime, "medium")}
        </Badge>
        <Badge tone="neutral">{inquiry.fulfilmentMethod === "DELIVERY" ? "Delivery" : "Pickup"}</Badge>
        <Badge tone={inquiry.assignedToId ? "blush" : "warning"} className="whitespace-normal break-anywhere">
          {inquiry.assignedToId ? `Assigned to ${inquiry.assignedToId === user.id ? "you" : (inquiry.assignedToName ?? "staff")}` : "Not assigned"}
        </Badge>
      </div>

      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_23rem]">
        {/* ── Main column ── */}
        <div className="grid min-w-0 content-start gap-6">
          {/* On narrow screens the order and the customer's contacts come first. */}
          {orderPanel ? <div className="min-w-0 lg:hidden">{orderPanel}</div> : null}
          <div className="min-w-0 lg:hidden">{customerPanel}</div>

          <Panel>
            <PanelHeader title="The brief" description="What the customer asked for, as they wrote it." />
            <InquiryBrief inquiry={inquiry} />
            <div className="mt-6 border-t border-line pt-5">
              <h3 className="text-sm font-semibold text-espresso">Inspiration photos</h3>
              <p className="mt-0.5 mb-3 text-sm text-muted">Private: only the customer and staff can open them.</p>
              <InquiryPhotos images={images} />
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title="Conversation"
              description={`${pluralise(staffReplies, "reply", "replies")} from the bakery, ${pluralise(customerReplies, "message")} from the customer.`}
            />
            <MessageThread messages={inquiry.messages} viewer="staff" customerName={inquiry.contact.name} />
            <div className="mt-6 border-t border-line pt-6">
              {canManage ? (
                <ReplyBox inquiryId={inquiry.id} as="staff" customerName={inquiry.contact.name} />
              ) : (
                <p className="text-sm text-muted">Managers reply to customers here. You can reach the customer directly with the contact buttons.</p>
              )}
            </div>
          </Panel>

          <QuotationSection detail={detail} canQuote={canQuote} orderNumber={order?.orderNumber ?? null} />
        </div>

        {/* ── Side column ── */}
        <div className="grid min-w-0 content-start gap-6">
          {orderPanel ? <div className="hidden min-w-0 lg:block">{orderPanel}</div> : null}
          <div className="hidden min-w-0 lg:block">{customerPanel}</div>

          <Panel>
            <PanelHeader title="Status and assignment" />
            {canManage ? (
              <InquiryControls
                key={`${inquiry.status}:${inquiry.assignedToId ?? ""}`}
                inquiryId={inquiry.id}
                status={inquiry.status}
                transitions={INQUIRY_TRANSITIONS[inquiry.status]}
                assignedToId={inquiry.assignedToId}
                assignedToName={inquiry.assignedToName}
                viewerId={user.id}
              />
            ) : (
              <div className="grid min-w-0 gap-3 text-sm">
                <p className="flex flex-wrap items-center gap-2 text-cocoa">
                  Status <StatusBadge kind="inquiry" status={inquiry.status} size="sm" />
                </p>
                <p className="break-anywhere text-cocoa">Assigned to {inquiry.assignedToId ? (inquiry.assignedToId === user.id ? "you" : (inquiry.assignedToName ?? "a staff member")) : "nobody yet"}.</p>
                <p className="text-muted">Managers change the status and assignment.</p>
              </div>
            )}
            <p className="mt-4 border-t border-line pt-3 text-xs text-muted">Last updated {formatInstant(inquiry.updatedAt)}.</p>
          </Panel>

          <Panel>
            <PanelHeader title="Internal note" description="Staff only. Never shown to the customer." />
            {canManage ? (
              <InternalNoteForm key={inquiry.internalNote} inquiryId={inquiry.id} note={inquiry.internalNote} />
            ) : inquiry.internalNote ? (
              <p className="text-sm break-words whitespace-pre-line text-cocoa">{inquiry.internalNote}</p>
            ) : (
              <p className="text-sm text-muted">No note yet.</p>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
