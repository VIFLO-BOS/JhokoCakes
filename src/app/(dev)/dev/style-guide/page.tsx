import { ArrowUpRight, CakeSlice, Clock, Plus, ShoppingBag, Trash2 } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { CopyButton } from "@/components/data/copy-button";
import { DefinitionList } from "@/components/data/definition-list";
import { EmptyState } from "@/components/data/empty-state";
import { FilterSelect } from "@/components/data/filter-select";
import { Markdown, Paragraphs } from "@/components/data/markdown";
import { Money } from "@/components/data/money";
import { PageHeader } from "@/components/data/page-header";
import { Pagination } from "@/components/data/pagination";
import { ResponsiveTable, type TableColumn } from "@/components/data/responsive-table";
import { SearchInput } from "@/components/data/search-input";
import { StatTile } from "@/components/data/stat-tile";
import { StatusBadge, statusLabel, type StatusKind } from "@/components/data/status-badge";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button, type ButtonVariant } from "@/components/ui/button";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetBody, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger, type SheetSide } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { formatDateKey } from "@/lib/dates";
import { toQuery } from "@/lib/utils";
import { ConfirmDemo, ErrorStateDemo, FormDemo, InputsDemo, LoadingButtonDemo, MenuDemo, ToastDemo } from "./demos";

export const metadata = { title: "Style guide", robots: { index: false } };

const PATH = "/dev/style-guide";
const PAGE_SIZE = 3;

const BUTTON_VARIANTS: ButtonVariant[] = ["primary", "secondary", "soft", "ghost", "destructive", "link"];
const BADGE_TONES: BadgeTone[] = ["neutral", "blush", "champagne", "success", "warning", "danger", "info", "dark"];
const SHEET_SIDES: SheetSide[] = ["right", "left", "bottom"];

const STATUS_SAMPLES: { kind: StatusKind; title: string; statuses: string[] }[] = [
  { kind: "order", title: "Order", statuses: ["PENDING_PAYMENT", "CONFIRMED", "IN_PRODUCTION", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY", "COMPLETED", "CANCELLED", "EXPIRED"] },
  { kind: "orderPayment", title: "Order payment", statuses: ["UNPAID", "PARTIALLY_PAID", "PAID", "PARTIALLY_REFUNDED", "REFUNDED"] },
  { kind: "payment", title: "Payment", statuses: ["INITIATED", "PENDING", "SUCCEEDED", "FAILED", "ABANDONED", "EXPIRED", "NEEDS_REVIEW", "NOT_REQUIRED"] },
  { kind: "refund", title: "Refund", statuses: ["REQUESTED", "PENDING", "PROCESSED", "FAILED"] },
  { kind: "delivery", title: "Delivery", statuses: ["PENDING", "SCHEDULED", "DISPATCHED", "COMPLETED", "FAILED"] },
  { kind: "quotation", title: "Quotation", statuses: ["DRAFT", "SENT", "ACCEPTED", "DECLINED", "EXPIRED", "WITHDRAWN", "CONVERTED"] },
  { kind: "inquiry", title: "Custom-order enquiry", statuses: ["new", "in_review", "awaiting_customer", "quoted", "accepted", "converted", "declined", "closed"] },
  { kind: "review", title: "Review", statuses: ["pending", "approved", "rejected"] },
  { kind: "product", title: "Product", statuses: ["draft", "published", "archived"] },
  { kind: "coupon", title: "Coupon", statuses: ["active", "scheduled", "expired", "inactive", "exhausted"] },
];

interface SampleOrder {
  reference: string;
  customer: string;
  item: string;
  status: string;
  payment: string;
  total: number;
  dueOn: string;
}

const SAMPLE_ORDERS: SampleOrder[] = [
  { reference: "JC-20418", customer: "Adaeze Okonkwo", item: "Red velvet celebration cake, 10 inch", status: "IN_PRODUCTION", payment: "PAID", total: 4_850_000, dueOn: "2026-12-19" },
  { reference: "JC-20417", customer: "Tunde Bakare", item: "Small chops platter for 30", status: "CONFIRMED", payment: "PARTIALLY_PAID", total: 12_500_000, dueOn: "2026-12-20" },
  { reference: "JC-20416", customer: "Oluwaseun Adeyemi-Williams", item: "Three-tier wedding cake, vanilla and coconut", status: "PENDING_PAYMENT", payment: "UNPAID", total: 125_000_000, dueOn: "2026-12-24" },
  { reference: "JC-20415", customer: "Ngozi Eze", item: "Box of 12 cupcakes", status: "OUT_FOR_DELIVERY", payment: "PAID", total: 1_800_050, dueOn: "2026-12-12" },
  { reference: "JC-20414", customer: "Ibrahim Musa", item: "Meat pie tray, 24 pieces", status: "READY_FOR_PICKUP", payment: "PAID", total: 2_400_000, dueOn: "2026-12-12" },
  { reference: "JC-20413", customer: "Funke Alabi", item: "Chocolate fudge cake, 8 inch", status: "COMPLETED", payment: "PAID", total: 3_200_000, dueOn: "2026-12-10" },
  { reference: "JC-20412", customer: "Chidi Nwosu", item: "Banana bread loaf", status: "CANCELLED", payment: "REFUNDED", total: 650_000, dueOn: "2026-12-09" },
];

const ORDER_COLUMNS: TableColumn<SampleOrder>[] = [
  { key: "reference", header: "Order", primary: true, cell: (order) => order.reference },
  { key: "customer", header: "Customer", cell: (order) => order.customer },
  { key: "item", header: "Item", hideOnMobile: true, cell: (order) => order.item },
  { key: "status", header: "Status", cell: (order) => <StatusBadge kind="order" status={order.status} size="sm" /> },
  { key: "payment", header: "Payment", cell: (order) => <StatusBadge kind="orderPayment" status={order.payment} size="sm" /> },
  { key: "due", header: "Due", cell: (order) => formatDateKey(order.dueOn, "short") },
  { key: "total", header: "Total", align: "right", cell: (order) => <Money amount={order.total} /> },
];

const ORDER_STATUS_OPTIONS = ["PENDING_PAYMENT", "CONFIRMED", "IN_PRODUCTION", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY", "COMPLETED", "CANCELLED"].map((status) => ({
  value: status,
  label: statusLabel("order", status),
}));

const DELIVERY_POLICY = `# Delivery and collection

We bake to order, so every cake leaves the kitchen **fresh on the day**.

## Before you order

- Celebration cakes need *at least 72 hours'* notice.
- Small chops and pastries can be ordered up to 4:00 PM for the next day.
- Delivery fees depend on your area and are shown at checkout.

## On the day

1. We message you when the rider sets off.
2. Someone must be there to receive the order.
3. Check the cake before the rider leaves.

Questions? [Send us a message](/contact) or email [hello@example.com](mailto:hello@example.com).
An unsafe address such as [this one](javascript:alert(1)) is shown as plain text, and <b>HTML</b> is never rendered.`;

const PRODUCT_DESCRIPTION = `Three layers of red velvet sponge with cream-cheese frosting, finished with a smooth buttercream coat.

Serves 20 to 25.
Keep chilled and bring to room temperature an hour before serving.`;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

function Section({ id, title, description, children }: { id: string; title: string; description?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="mt-12 min-w-0 scroll-mt-8 border-t border-line pt-8">
      <h2 id={`${id}-title`} className="text-h3">
        {title}
      </h2>
      {description ? <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p> : null}
      <div className="mt-6 grid min-w-0 gap-8">{children}</div>
    </section>
  );
}

function Example({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-eyebrow mb-3 text-muted">{label}</p>
      {children}
    </div>
  );
}

/** Buttons side by side from 320px; stacked full-width below it. */
function ButtonRow({ children }: { children: ReactNode }) {
  return <div className="flex min-w-0 flex-col gap-2 2xs:flex-row 2xs:flex-wrap 2xs:items-center">{children}</div>;
}

export default async function StyleGuidePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();

  const params = await searchParams;
  const query = first(params.q).trim().toLowerCase();
  const status = first(params.status);
  const selected = first(params.order);

  const matching = SAMPLE_ORDERS.filter(
    (order) => (!status || order.status === status) && (!query || `${order.reference} ${order.customer} ${order.item}`.toLowerCase().includes(query)),
  );
  const pageCount = Math.max(1, Math.ceil(matching.length / PAGE_SIZE));
  const page = Math.min(Math.max(Number.parseInt(first(params.page), 10) || 1, 1), pageCount);
  const visible = matching.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const listHref = (overrides: { page?: number; order?: string }) =>
    `${PATH}${toQuery({ q: first(params.q), status, page: overrides.page && overrides.page > 1 ? overrides.page : undefined, order: overrides.order })}#tables`;

  return (
    <main className="container-page section-y-sm">
      <PageHeader
        eyebrow="Development only"
        title="Style guide"
        description="Every shared component in its main states. Check this page at 250px wide before shipping a change to any of them."
        backHref="/"
        backLabel="Back to the site"
        actions={
          <Button asChild variant="secondary">
            <Link href="#forms">Jump to forms</Link>
          </Button>
        }
      />

      <Section id="buttons" title="Buttons" description="Pills. Default height 44px; small (36px) is for dense dashboard rows only.">
        <Example label="Variants">
          <ButtonRow>
            {BUTTON_VARIANTS.map((variant) => (
              <Button key={variant} variant={variant}>
                {variant === "link" ? "View the full menu" : variant.charAt(0).toUpperCase() + variant.slice(1)}
              </Button>
            ))}
          </ButtonRow>
        </Example>
        <Example label="Sizes and icons">
          <ButtonRow>
            <Button size="sm">Small</Button>
            <Button size="md">
              <ShoppingBag aria-hidden="true" />
              Add to cart
            </Button>
            <Button size="lg">
              Order this cake
              <ArrowUpRight aria-hidden="true" />
            </Button>
            <Button size="icon" variant="soft" aria-label="Add another tier">
              <Plus aria-hidden="true" />
            </Button>
            <Button size="icon-sm" variant="ghost" aria-label="Remove item">
              <Trash2 aria-hidden="true" />
            </Button>
          </ButtonRow>
        </Example>
        <Example label="Disabled and loading (loading keeps the width)">
          <ButtonRow>
            {BUTTON_VARIANTS.filter((variant) => variant !== "link").map((variant) => (
              <Button key={variant} variant={variant} disabled>
                Sold out
              </Button>
            ))}
            <Button loading>Placing order</Button>
            <Button variant="secondary" loading>
              Saving
            </Button>
            <LoadingButtonDemo />
          </ButtonRow>
        </Example>
        <Example label="Full width, long label, and a link styled as a button">
          <div className="grid max-w-md min-w-0 gap-2">
            <Button fullWidth>Continue to delivery details and payment</Button>
            <Button asChild variant="secondary" fullWidth>
              <Link href="#tables">See the orders table</Link>
            </Button>
          </div>
        </Example>
      </Section>

      <Section id="badges" title="Badges and statuses" description="Soft backgrounds with the matching strong text colour. Status wording is written for customers.">
        <Example label="Tones">
          <div className="flex min-w-0 flex-wrap gap-2">
            {BADGE_TONES.map((tone) => (
              <Badge key={tone} tone={tone}>
                {tone.charAt(0).toUpperCase() + tone.slice(1)}
              </Badge>
            ))}
            <Badge tone="champagne" size="sm">
              <CakeSlice aria-hidden="true" />
              Bestseller
            </Badge>
            <Badge tone="info" size="sm">
              <Clock aria-hidden="true" />
              72 hours' notice
            </Badge>
          </div>
        </Example>
        <div className="grid min-w-0 gap-6 lg:grid-cols-2">
          {STATUS_SAMPLES.map((sample) => (
            <Example key={sample.kind} label={sample.title}>
              <div className="flex min-w-0 flex-wrap gap-2">
                {sample.statuses.map((value) => (
                  <StatusBadge key={value} kind={sample.kind} status={value} />
                ))}
              </div>
            </Example>
          ))}
        </div>
      </Section>

      <Section id="controls" title="Form controls" description="44px tall, 16px text, 12px corners. Invalid controls take a danger border.">
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <div className="grid min-w-0 gap-1.5">
            <Label htmlFor="sg-name">Name on the cake</Label>
            <Input id="sg-name" placeholder="Happy birthday, Kemi" />
          </div>
          <div className="grid min-w-0 gap-1.5">
            <Label htmlFor="sg-phone">Phone number (invalid)</Label>
            <Input id="sg-phone" type="tel" inputMode="tel" defaultValue="0803 12" aria-invalid="true" aria-describedby="sg-phone-error" />
            <p id="sg-phone-error" className="text-sm font-medium text-danger">
              Enter a full Nigerian phone number.
            </p>
          </div>
          <div className="grid min-w-0 gap-1.5">
            <Label htmlFor="sg-coupon">Coupon code (disabled)</Label>
            <Input id="sg-coupon" defaultValue="DETTY-DECEMBER" disabled />
          </div>
          <div className="grid min-w-0 gap-1.5">
            <Label htmlFor="sg-zone">Delivery area (native select)</Label>
            <NativeSelect id="sg-zone" defaultValue="mainland">
              <option value="island">Lagos Island and Victoria Island</option>
              <option value="mainland">Lagos Mainland</option>
              <option value="lekki">Lekki and Ajah</option>
            </NativeSelect>
          </div>
          <div className="grid min-w-0 gap-1.5">
            <Label htmlFor="sg-flavour">Sponge flavour (Radix select)</Label>
            <Select defaultValue="red-velvet">
              <SelectTrigger id="sg-flavour">
                <SelectValue placeholder="Choose a flavour" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectLabel>Classics</SelectLabel>
                  <SelectItem value="vanilla">Vanilla bean</SelectItem>
                  <SelectItem value="red-velvet">Red velvet</SelectItem>
                  <SelectItem value="chocolate">Dark chocolate</SelectItem>
                </SelectGroup>
                <SelectSeparator />
                <SelectGroup>
                  <SelectLabel>Seasonal</SelectLabel>
                  <SelectItem value="coconut">Toasted coconut</SelectItem>
                  <SelectItem value="zobo" disabled>
                    Zobo and ginger (back in January)
                  </SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
          <div className="grid min-w-0 gap-1.5">
            <Label htmlFor="sg-empty-select">Icing (no choice yet)</Label>
            <Select>
              <SelectTrigger id="sg-empty-select">
                <SelectValue placeholder="Choose an icing" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="buttercream">Buttercream</SelectItem>
                <SelectItem value="fondant">Fondant</SelectItem>
                <SelectItem value="cream-cheese">Cream cheese</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid min-w-0 gap-1.5 sm:col-span-2">
            <Label htmlFor="sg-note">Note for the baker</Label>
            <Textarea id="sg-note" placeholder="Allergies, colours, a reference photo you will send…" />
          </div>
        </div>
        <Example label="Checkbox, switch">
          <div className="grid min-w-0 gap-4">
            <div className="flex min-w-0 items-start gap-3">
              <Checkbox id="sg-candles" defaultChecked />
              <Label htmlFor="sg-candles" className="leading-5">
                Add candles and a cake topper
              </Label>
            </div>
            <div className="flex min-w-0 items-start gap-3">
              <Checkbox id="sg-partial" checked="indeterminate" />
              <Label htmlFor="sg-partial" className="leading-5">
                Some items selected (indeterminate)
              </Label>
            </div>
            <div className="flex min-w-0 items-start gap-3">
              <Checkbox id="sg-disabled-check" disabled />
              <Label htmlFor="sg-disabled-check" className="leading-5 text-muted">
                Sugar-free sponge (not available for this cake)
              </Label>
            </div>
            <div className="flex max-w-md min-w-0 items-start justify-between gap-4">
              <Label htmlFor="sg-featured" className="leading-6">
                Feature this product on the home page
              </Label>
              <Switch id="sg-featured" defaultChecked />
            </div>
            <div className="flex max-w-md min-w-0 items-start justify-between gap-4">
              <Label htmlFor="sg-stock" className="leading-6 text-muted">
                Track stock (disabled)
              </Label>
              <Switch id="sg-stock" disabled />
            </div>
          </div>
        </Example>
        <Example label="Money, quantity, tags, time, password, radio group">
          <InputsDemo />
        </Example>
      </Section>

      <Section
        id="forms"
        title="Forms"
        description="useZodForm with the bound field components. Leave fields empty and submit to see validation; “Apply server errors” shows applyActionErrors and FormRootError."
      >
        <Panel className="max-w-3xl">
          <PanelHeader title="Order a celebration cake" description="A working form: nothing is sent anywhere." />
          <PanelBody>
            <FormDemo />
          </PanelBody>
        </Panel>
      </Section>

      <Section id="overlays" title="Overlays" description="Deep-brown overlay at 50%. Dialogs become a bottom sheet below 480px; side sheets fill the screen below 480px.">
        <Example label="Dialog">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="secondary">Change delivery date</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Change the delivery date</DialogTitle>
                <DialogDescription>Order JC-20418 is due on {formatDateKey("2026-12-19")}. We need 72 hours to move a celebration cake.</DialogDescription>
              </DialogHeader>
              <div className="mt-4 grid min-w-0 gap-1.5">
                <Label htmlFor="sg-new-date">New date</Label>
                <Input id="sg-new-date" type="date" defaultValue="2026-12-21" min="2026-12-04" />
              </div>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="ghost">Keep the date</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button>Use this date</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </Example>
        <Example label="Sheets">
          <ButtonRow>
            {SHEET_SIDES.map((side) => (
              <Sheet key={side}>
                <SheetTrigger asChild>
                  <Button variant="soft">Open from the {side}</Button>
                </SheetTrigger>
                <SheetContent side={side}>
                  <SheetHeader>
                    <SheetTitle>Your cart</SheetTitle>
                    <SheetDescription>2 items, collected from the bakery.</SheetDescription>
                  </SheetHeader>
                  <SheetBody>
                    <DefinitionList
                      items={[
                        { label: "Red velvet celebration cake, 10 inch", value: <Money amount={4_850_000} /> },
                        { label: "Box of 12 cupcakes", value: <Money amount={1_800_000} /> },
                        { label: "Subtotal", value: <Money amount={6_650_000} className="text-base" /> },
                      ]}
                    />
                  </SheetBody>
                  <SheetFooter>
                    <SheetClose asChild>
                      <Button fullWidth>Continue to checkout</Button>
                    </SheetClose>
                    <SheetClose asChild>
                      <Button variant="ghost" fullWidth>
                        Keep shopping
                      </Button>
                    </SheetClose>
                  </SheetFooter>
                </SheetContent>
              </Sheet>
            ))}
          </ButtonRow>
        </Example>
        <Example label="Confirm dialog (default and danger, with a pending state)">
          <ConfirmDemo />
        </Example>
        <Example label="Popover, dropdown menu, tooltip">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="secondary">Allergen information</Button>
              </PopoverTrigger>
              <PopoverContent>
                <p className="font-semibold">Contains</p>
                <p className="mt-1 text-sm text-cocoa">Wheat, eggs and milk. Baked in a kitchen that also handles groundnuts and tree nuts.</p>
              </PopoverContent>
            </Popover>
            <MenuDemo />
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Preparation time">
                    <Clock aria-hidden="true" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Ready in about 3 days from confirmation.</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </Example>
        <Example label="Toasts">
          <ToastDemo />
        </Example>
      </Section>

      <Section id="disclosure" title="Tabs and accordion">
        <Example label="Tabs (the list scrolls sideways inside itself on narrow screens)">
          <Tabs defaultValue="details">
            <TabsList aria-label="Product information">
              <TabsTrigger value="details">Details</TabsTrigger>
              <TabsTrigger value="ingredients">Ingredients</TabsTrigger>
              <TabsTrigger value="delivery">Delivery and collection</TabsTrigger>
              <TabsTrigger value="reviews">Reviews</TabsTrigger>
              <TabsTrigger value="care" disabled>
                Care guide
              </TabsTrigger>
            </TabsList>
            <TabsContent value="details">
              <Paragraphs text={PRODUCT_DESCRIPTION} className="max-w-2xl text-cocoa" />
            </TabsContent>
            <TabsContent value="ingredients">
              <p className="max-w-2xl text-cocoa">Flour, butter, sugar, free-range eggs, buttermilk, cocoa, cream cheese, vanilla.</p>
            </TabsContent>
            <TabsContent value="delivery">
              <p className="max-w-2xl text-cocoa">Delivered chilled between 9:00 AM and 6:00 PM, or collected from the bakery.</p>
            </TabsContent>
            <TabsContent value="reviews">
              <p className="max-w-2xl text-cocoa">Reviews appear here once customers have left them.</p>
            </TabsContent>
          </Tabs>
        </Example>
        <Example label="Accordion">
          <Accordion type="single" collapsible defaultValue="notice" className="max-w-2xl border-t border-line">
            <AccordionItem value="notice">
              <AccordionTrigger>How much notice do you need for a celebration cake?</AccordionTrigger>
              <AccordionContent>At least 72 hours. Wedding cakes and anything with sugar flowers need two weeks.</AccordionContent>
            </AccordionItem>
            <AccordionItem value="deposit">
              <AccordionTrigger>Can I pay a deposit and settle the balance later?</AccordionTrigger>
              <AccordionContent>Yes, for custom orders. The balance is due before the cake leaves the kitchen.</AccordionContent>
            </AccordionItem>
            <AccordionItem value="allergens">
              <AccordionTrigger>Do you bake nut-free or egg-free cakes?</AccordionTrigger>
              <AccordionContent>We can leave nuts out of a recipe, but our kitchen handles them every day, so we cannot promise a cake is free of traces.</AccordionContent>
            </AccordionItem>
          </Accordion>
        </Example>
      </Section>

      <Section id="feedback" title="Notices and surfaces">
        <Example label="Alerts">
          <div className="grid max-w-2xl min-w-0 gap-3">
            <Alert tone="info" title="Orders for Christmas Eve close on 20 December">
              After that we can only offer what is in the display counter.
            </Alert>
            <Alert tone="success" title="Payment received">
              We have emailed your receipt to adaeze.okonkwo@example.com.
            </Alert>
            <Alert
              tone="warning"
              title="Your payment window closes in 12 minutes"
              action={
                <Button size="sm" variant="secondary">
                  Pay now
                </Button>
              }
            >
              After that the order is released and the date may no longer be free.
            </Alert>
            <Alert tone="danger">We could not verify that payment. Your card has not been charged.</Alert>
            <Alert tone="neutral" icon={<CakeSlice aria-hidden="true" className="size-5" />}>
              Online card payments are not set up on this site yet. Pay by bank transfer for now.
            </Alert>
          </div>
        </Example>
        <Example label="Panel">
          <Panel className="max-w-2xl">
            <PanelHeader
              title="Delivery details"
              description="Shown to the rider and on the customer's receipt."
              action={
                <Button size="sm" variant="secondary">
                  Edit
                </Button>
              }
            />
            <PanelBody>
              <DefinitionList
                items={[
                  { label: "Recipient", value: "Adaeze Okonkwo" },
                  { label: "Phone", value: "0803 555 0142" },
                  { label: "Address", value: "14B Admiralty Way, Lekki Phase 1, Lagos" },
                  { label: "Email", value: "adaeze.okonkwo.celebrations@example.com" },
                  {
                    label: "Reference",
                    value: (
                      <span className="flex flex-wrap items-center gap-2">
                        JC-20418-RV10
                        <CopyButton value="JC-20418-RV10" size="sm" />
                      </span>
                    ),
                  },
                ]}
              />
            </PanelBody>
          </Panel>
        </Example>
        <Example label="Definition list in two columns">
          <DefinitionList
            columns={2}
            items={[
              { label: "Placed", value: "3 Dec 2026, 10:42 AM" },
              { label: "Due", value: formatDateKey("2026-12-19") },
              { label: "Method", value: "Delivery" },
              { label: "Total", value: <Money amount={4_850_000} /> },
            ]}
          />
        </Example>
        <Example label="Avatar, spinner, separator, skeleton">
          <div className="grid min-w-0 gap-4">
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              <Avatar name="Adaeze Okonkwo" size="sm" />
              <Avatar name="Tunde Bakare" />
              <Avatar name="Jhoko" size="lg" />
              <Spinner label="Loading orders" />
              <Spinner className="size-8 text-champagne-ink" label="Loading products" />
            </div>
            <Separator />
            <div className="flex h-6 items-center gap-3 text-sm text-cocoa">
              <span>Serves 20</span>
              <Separator orientation="vertical" />
              <span>10 inch</span>
              <Separator orientation="vertical" />
              <span>3 layers</span>
            </div>
            <div className="grid max-w-sm min-w-0 gap-3" role="status" aria-label="Loading product">
              <Skeleton className="aspect-[4/3] w-full rounded-media" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          </div>
        </Example>
        <Example label="Scroll area">
          <ScrollArea className="h-40 max-w-sm rounded-control border border-line bg-white">
            <ul className="p-3 text-sm text-cocoa">
              {["Vanilla bean", "Red velvet", "Dark chocolate", "Toasted coconut", "Lemon drizzle", "Carrot and walnut", "Banana", "Coffee and caramel", "Strawberry", "Marble", "Fruit cake"].map(
                (flavour) => (
                  <li key={flavour} className="border-b border-line py-2 last:border-b-0">
                    {flavour}
                  </li>
                ),
              )}
            </ul>
          </ScrollArea>
        </Example>
      </Section>

      <Section id="tables" title="Lists and tables" description="A real table from 768px; labelled cards below. Search, filter and page live in the address, as on every list page.">
        <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatTile label="Orders today" value={12} hint="3 awaiting payment" tone="warning" href={`${PATH}?status=PENDING_PAYMENT#tables`} />
          <StatTile label="Revenue this week" value={<Money amount={184_250_000} />} hint="From 46 paid orders" tone="success" />
          <StatTile label="In the oven" value={5} hint="Due by Saturday" />
          <StatTile label="Refunds" value={<Money amount={650_000} />} hint="1 failed and needs attention" tone="danger" />
        </div>

        <div className="grid min-w-0 gap-4">
          <Suspense fallback={<Skeleton className="h-11 w-full" />}>
            <div className="grid min-w-0 items-end gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
              <SearchInput placeholder="Search orders" />
              <FilterSelect paramName="status" label="Status" options={ORDER_STATUS_OPTIONS} allLabel="All statuses" />
            </div>
          </Suspense>
          {selected ? (
            <Alert tone="neutral" role="status">
              You followed the row link for order {selected}.
            </Alert>
          ) : null}
          <ResponsiveTable
            caption="Sample orders"
            rows={visible}
            columns={ORDER_COLUMNS}
            rowKey={(order) => order.reference}
            rowHref={(order) => listHref({ page, order: order.reference })}
            empty={
              <EmptyState
                icon={<ShoppingBag />}
                title="No orders match"
                description="Try a different search or clear the status filter."
                action={
                  <Button asChild variant="secondary">
                    <Link href={`${PATH}#tables`}>Clear filters</Link>
                  </Button>
                }
              />
            }
          />
          <Pagination page={page} pageCount={pageCount} makeHref={(target) => listHref({ page: target })} />
        </div>

        <Example label="Pagination with many pages">
          <Pagination page={6} pageCount={24} makeHref={(target) => `${PATH}?demoPage=${target}#tables`} />
        </Example>
        <Example label="Table without row links">
          <ResponsiveTable caption="Sample orders without links" rows={SAMPLE_ORDERS.slice(0, 2)} columns={ORDER_COLUMNS} rowKey={(order) => order.reference} />
        </Example>
        <Example label="Empty and error states">
          <div className="grid min-w-0 gap-4 lg:grid-cols-2">
            <EmptyState
              icon={<CakeSlice />}
              title="No saved cakes yet"
              description="Tap the heart on any cake to keep it here for later."
              action={
                <Button asChild>
                  <Link href="/shop">Browse the shop</Link>
                </Button>
              }
            />
            <ErrorStateDemo />
          </div>
        </Example>
      </Section>

      <Section id="content" title="Content" description="Markdown is rendered by a small, safe renderer: no HTML passes through, and only ordinary links are kept.">
        <div className="grid min-w-0 gap-8 lg:grid-cols-2">
          <Example label="Markdown">
            <Markdown source={DELIVERY_POLICY} />
          </Example>
          <Example label="Paragraphs (plain text split on blank lines)">
            <Paragraphs text={PRODUCT_DESCRIPTION} className="text-cocoa" />
            <div className="mt-6 flex min-w-0 flex-wrap items-center gap-3">
              <Money amount={4_850_000} className="text-2xl" />
              <Money amount={125_000_050} className="text-cocoa" />
              <Money amount={2_500_000} showZeroKobo className="text-sm text-muted line-through" />
            </div>
          </Example>
        </div>
      </Section>
    </main>
  );
}
