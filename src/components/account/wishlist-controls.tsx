"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { removeWishlistItem, toggleWishlistItem } from "@/modules/customers/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";

/** Takes one product off the wishlist, with a moment to undo it. */
export function RemoveFromWishlist({ productId, name }: { productId: string; name: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  // Runs from the toast after this card has left the page, so it uses no component state.
  const undo = async () => {
    const result = await toggleWishlistItem({ productId });
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    toast.success(result.data.saved ? `${name} is back on your wishlist` : `Removed ${name} from your wishlist`);
    router.refresh();
  };

  const remove = () =>
    start(async () => {
      const result = await removeWishlistItem({ productId });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(`Removed ${name} from your wishlist`, { action: { label: "Undo", onClick: undo } });
      router.refresh();
    });

  return (
    <Button variant="ghost" fullWidth onClick={remove} loading={pending} aria-label={`Remove ${name} from your wishlist`}>
      <Trash2 aria-hidden />
      Remove
    </Button>
  );
}

/** Saved products that are no longer on sale are hidden from the grid; this clears them out. */
export function HiddenWishlistItems({ productIds }: { productIds: string[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const count = productIds.length;

  const clear = () =>
    start(async () => {
      for (const productId of productIds) {
        const result = await removeWishlistItem({ productId });
        if (!result.ok) {
          toast.error(result.message);
          router.refresh();
          return;
        }
      }
      toast.success(count === 1 ? "Removed the unavailable item" : `Removed ${count} unavailable items`);
      router.refresh();
    });

  return (
    <Alert
      tone="neutral"
      title={count === 1 ? "One saved item is no longer on sale" : `${count} saved items are no longer on sale`}
      action={
        <Button variant="secondary" size="sm" className="min-h-11" onClick={clear} loading={pending}>
          {count === 1 ? "Remove it" : "Remove them"}
        </Button>
      }
    >
      {count === 1 ? "It is hidden from your wishlist." : "They are hidden from your wishlist."} If it comes back, you can save it again from its page.
    </Alert>
  );
}
