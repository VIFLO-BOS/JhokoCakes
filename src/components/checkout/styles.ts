/**
 * Class strings shared by the cart, checkout, payment, confirmation and tracking screens, so the
 * purchase flow reads as one calm, flat family: raised panels with a hairline, no glow except at
 * the foot of the order summary, 8px wells inside a panel.
 */

/** The page box: the site container with the flow's vertical rhythm (quieter than a storefront section). */
export const FLOW_PAGE = "container-site pt-10 pb-16 min-[50.625rem]:pt-14 min-[50.625rem]:pb-24";
/** The same for a page that is one short column (a lookup form, a status). */
export const FLOW_PAGE_NARROW = "container-site-narrow pt-10 pb-16 min-[50.625rem]:pt-14 min-[50.625rem]:pb-24";

/** A raised panel. Add `glow-foot` for the order summary only. */
export const PANEL = "card-noir min-w-0 p-4 2xs:p-5 sm:p-7 print:break-inside-avoid";
/** A panel's own heading. */
export const PANEL_TITLE = "text-item-title text-fg";
/** A well inside a panel: applied coupon, area details, a started payment. */
export const WELL = "rounded-lg border border-hair-10 bg-noir-sunken p-3.5";

/** A link inside a sentence. */
export const TEXT_LINK = "font-medium text-fg underline decoration-hair-35 underline-offset-4 transition-colors duration-200 hover:text-gold-bright hover:decoration-gold-bright";
/** A link that stands alone under a block: 44px tall. */
export const QUIET_LINK = `inline-flex min-h-11 items-center ${TEXT_LINK}`;
/** A small text button beside a control (remove, edit): 44px tall, no fill. */
export const TEXT_BUTTON = "inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-[0.9375rem] font-medium text-fg-80 transition-colors duration-200 hover:text-gold-bright disabled:opacity-50";

/** A product photograph's frame in a list row: 8px corners, dark while the image loads. */
export const THUMB = "relative shrink-0 overflow-hidden rounded-lg border border-hair-10 bg-noir-sunken";
