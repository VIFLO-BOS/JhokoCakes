/**
 * Looks of the round cart control at the foot of a storefront card.
 *
 * A bag always means "adds now" and is filled gold. An arrow always means "opens the product" and
 * is an outlined disc (ArrowDisc) inside a link. Both are 44px targets that sit above the card's
 * stretched link, so pressing one never opens the product by accident.
 */

/** The 44px round target, shared by the add button and the arrow links. It carries its own gold focus ring because the card is dark on any page. */
export const cartTarget = "relative z-[2] grid size-11 shrink-0 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-bright";

/** The filled gold disc of the add button: the same metal as the gold pill button, with dark ink. */
export const cartCircle = `${cartTarget} btn-gold transition-[filter,transform] duration-150 motion-safe:active:scale-[0.96] disabled:cursor-progress disabled:opacity-70`;
