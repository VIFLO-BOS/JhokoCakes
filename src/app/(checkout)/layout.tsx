import Link from "next/link";
import { ArrowLeft, Lock } from "lucide-react";
import { LogoLink } from "@/components/brand/logo";
import { CartProvider } from "@/components/cart/cart-context";

/** Purchase flow: logo and a way back, nothing to distract from finishing the order. */
export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      <header className="border-b border-line bg-white">
        <div className="container-page flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
          <LogoLink logoClassName="h-14" />
          <div className="flex items-center gap-4 text-sm text-cocoa">
            <span className="hidden items-center gap-1.5 xs:inline-flex">
              <Lock className="size-3.5" aria-hidden />
              Secure checkout
            </span>
            <Link href="/shop" className="inline-flex items-center gap-1.5 font-medium text-espresso hover:underline">
              <ArrowLeft className="size-4" aria-hidden />
              <span>Keep shopping</span>
            </Link>
          </div>
        </div>
      </header>
      <main id="main" className="min-h-[70vh]">
        {children}
      </main>
      <footer className="border-t border-line">
        <div className="container-page flex flex-col gap-2 py-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>Payments are processed securely by Paystack. We never see your card details.</p>
          <nav aria-label="Policies" className="flex flex-wrap gap-x-4 gap-y-1">
            <Link href="/delivery" className="hover:text-espresso hover:underline">
              Delivery
            </Link>
            <Link href="/terms" className="hover:text-espresso hover:underline">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-espresso hover:underline">
              Privacy
            </Link>
            <Link href="/contact" className="hover:text-espresso hover:underline">
              Help
            </Link>
          </nav>
        </div>
      </footer>
    </CartProvider>
  );
}
