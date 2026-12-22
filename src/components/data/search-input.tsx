"use client";

import { Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

const DEBOUNCE_MS = 350;

export interface SearchInputProps {
  /** The URL search parameter this input reads and writes. */
  paramName?: string;
  placeholder?: string;
  className?: string;
}

/**
 * A search box bound to a URL parameter. Typing updates the address (debounced) with `router.replace`
 * and drops `page`, so the list starts again from its first page.
 */
export function SearchInput({ paramName = "q", placeholder = "Search", className }: SearchInputProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  const current = searchParams.get(paramName) ?? "";
  const [text, setText] = useState(current);
  /** The last value this input wrote to the address, to tell its own updates from navigation elsewhere. */
  const written = useRef(current);

  // The address changed from elsewhere (a "clear filters" link, the back button): show its value.
  useEffect(() => {
    if (pending || current === written.current) return;
    written.current = current;
    setText(current);
  }, [current, pending]);

  // Write the typed text to the address once typing pauses.
  useEffect(() => {
    const next = text.trim();
    if (next === written.current) return;
    const timer = window.setTimeout(() => {
      written.current = next;
      const params = new URLSearchParams(window.location.search);
      if (next) params.set(paramName, next);
      else params.delete(paramName);
      params.delete("page");
      const query = params.toString();
      startTransition(() => {
        router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
      });
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [text, paramName, pathname, router]);

  return (
    <div role="search" className={cn("relative w-full min-w-0", className)}>
      <span aria-hidden={!pending} className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-cocoa">
        {pending ? <Spinner className="size-4" label="Searching" /> : <Search aria-hidden="true" className="size-4" />}
      </span>
      <Input
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        aria-label={placeholder}
        placeholder={placeholder}
        value={text}
        onChange={(event) => setText(event.target.value)}
        className="pr-11 pl-10 [&::-webkit-search-cancel-button]:appearance-none"
      />
      {text ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => setText("")}
          // inset-y-0 with my-auto keeps the 44px button centred when the field is 48px tall (noir).
          className="absolute inset-y-0 right-0 my-auto inline-flex size-11 items-center justify-center rounded-control text-cocoa transition-colors duration-150 ease-brand hover:text-espresso"
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      ) : null}
    </div>
  );
}
