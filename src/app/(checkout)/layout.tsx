import type { Viewport } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { paymentsConfigured } from "@/modules/payments";
import { LogoLink } from "@/components/brand/logo";
import { CartProvider } from "@/components/cart/cart-context";
import { MotionRoot } from "@/components/motion/reveal";

/** The browser's own chrome (address bar, status bar) matches the dark page. */
export const viewport: Viewport = { themeColor: "#0A0703" };

const FOOT_LINK = "inline-flex min-h-11 min-w-11 items-center text-fg-60 underline-offset-4 transition-colors duration-200 hover:text-gold-bright hover:underline";

/**
 * The purchase flow: the brand lockup and a way back to the menu, nothing else to pull the
 * customer away from finishing the order. Dark like the rest of the storefront, with no full
 * navigation, no cart drawer and no eased scrolling (forms scroll natively). Printing makes the
 * page white through the print rules in globals.css; `no-print` drops the chrome.
 */
export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  // Said only when it is true: with no payment keys configured nothing is processed by Paystack.
  const paystack = paymentsConfigured();
  return (
    <CartProvider>
      <div data-theme="noir" className="flex flex-col">
        <header className="border-b border-hair-10">
          <div className="container-site flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
            <LogoLink size="md" />
            <Link href="/shop" className="no-print inline-flex min-h-11 items-center gap-1.5 rounded-full text-fg-80 transition-colors duration-200 hover:text-gold-bright">
              <ArrowLeft className="size-4 shrink-0" aria-hidden />
              <span>Keep shopping</span>
            </Link>
          </div>
        </header>
        <MotionRoot>
          <main id="main" className="min-h-[70vh] flex-1">
            {children}
          </main>
        </MotionRoot>
        <footer className="no-print border-t border-hair-10">
          <div className="container-site flex flex-col gap-x-8 gap-y-2 py-6 text-sm text-fg-60 md:flex-row md:items-center md:justify-between">
            {paystack ? <p className="max-w-[60ch]">Payments are processed by Paystack. We never see your card details.</p> : null}
            <nav aria-label="Policies" className="flex flex-wrap gap-x-4 md:ml-auto">
              <Link href="/delivery" className={FOOT_LINK}>
                Delivery
              </Link>
              <Link href="/terms" className={FOOT_LINK}>
                Terms
              </Link>
              <Link href="/privacy" className={FOOT_LINK}>
                Privacy
              </Link>
              <Link href="/contact" className={FOOT_LINK}>
                Help
              </Link>
            </nav>
          </div>
        </footer>
      </div>
    </CartProvider>
  );
}
