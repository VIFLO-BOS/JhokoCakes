/**
 * Written definitions of the overview's figures, in the words staff read beside each one.
 * Each restates the documented rule of the function in `modules/analytics` (or `modules/orders`)
 * that computes it; change both together. Net revenue and average order value use
 * `REVENUE_DEFINITIONS` from `modules/analytics` directly.
 */
export const OVERVIEW_DEFINITIONS = {
  gross: "Successful payments, counted on the Lagos day they were paid. Refunds and provider fees are not subtracted.",
  refunded: "Refunds completed in the period (confirmed by the provider, or recorded by hand), counted on the day they completed.",
  paidOrders: "Orders that received at least one successful payment in the period, each counted once.",
  placed: "Orders placed in the period, whatever has happened to them since. Includes orders still awaiting payment and ones that expired unpaid.",
  completed: "Orders marked completed (delivered or collected) in the period, whenever they were placed.",
  cancelled: "Orders cancelled in the period, whenever they were placed.",
  awaitingPayment: "Orders placed and not yet paid (or whose deposit is not yet paid), right now. They expire if payment does not arrive in time.",
  toPrepare: "Confirmed orders that have not been started, right now.",
  inProgress: "Orders being prepared, ready for pickup or out for delivery, right now.",
  sales: "Money received each Lagos day from successful payments. Refunds are not subtracted.",
  bestsellers: "Items on orders that received a successful payment in the period, ranked by quantity sold, then by value. The value is the items’ full price on the order after discounts, even when only a deposit has been paid so far, so it can exceed the money received.",
  upcoming: "Confirmed and in-progress orders scheduled for today or tomorrow (Lagos dates), soonest first.",
  overdue: "Confirmed and in-progress orders scheduled before today that are not completed or cancelled.",
  lowStock: "Active sizes of stock-counted products at or below the product's low-stock alert level.",
} as const;

export type OverviewDefinitionKey = keyof typeof OVERVIEW_DEFINITIONS;
