/** A resting block in the tile colour. It pulses downward from that colour, as the product card's placeholder does. */
function Block({ className }: { className: string }) {
  return <div aria-hidden className={`max-w-full animate-pulse bg-noir-tile ${className}`} />;
}

/** Placeholder in the shape of the product page, so nothing jumps when it arrives. */
export default function ProductLoading() {
  return (
    <div className="container-site pt-4 pb-24 min-[50.625rem]:pt-8" aria-busy="true">
      <p className="sr-only" role="status">
        Loading product…
      </p>
      <Block className="h-5 w-48 rounded-full" />
      <div className="mt-4 grid min-w-0 gap-8 min-[50.625rem]:mt-6 min-[50.625rem]:grid-cols-2 min-[67.5rem]:gap-12 min-[90rem]:gap-14">
        {/* The gallery's frame, mat, photograph and thumbnails. */}
        <div className="flex min-w-0 flex-col gap-3 self-start rounded-2xl border border-hair-10 bg-noir-raised p-3">
          <Block className="aspect-[4/3] w-full rounded-lg" />
          <div className="flex gap-2">
            {Array.from({ length: 3 }, (_, index) => (
              <Block key={index} className="size-14 shrink-0 rounded-lg min-[22.5rem]:size-16 min-[67.5rem]:size-[4.5rem]" />
            ))}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <div className="flex items-start justify-between gap-3">
            <Block className="h-[2.875rem] w-32 rounded-full" />
            <Block className="size-11 shrink-0 rounded-full" />
          </div>
          <Block className="h-9 w-4/5 rounded-full min-[67.5rem]:h-11" />
          <Block className="h-5 w-3/5 rounded-full" />
          {/* The price panel. */}
          <div className="flex flex-col gap-3 rounded-2xl border border-hair-10 bg-noir-raised p-5">
            <Block className="h-8 w-36 rounded-full" />
            <div className="h-px bg-hair-10" />
            <Block className="h-4 w-44 rounded-full" />
          </div>
          <div className="flex flex-col gap-2.5">
            <Block className="h-4 w-full rounded-full" />
            <Block className="h-4 w-11/12 rounded-full" />
            <Block className="h-4 w-3/4 rounded-full" />
          </div>
          {/* Choice pills. */}
          <div className="mt-2 flex flex-col gap-2">
            <Block className="h-4 w-16 rounded-full" />
            {Array.from({ length: 3 }, (_, index) => (
              <Block key={index} className="h-14 w-full rounded-[1.375rem]" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
