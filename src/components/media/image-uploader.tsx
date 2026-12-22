"use client";

import { ArrowLeft, ArrowRight, ImagePlus, Trash2 } from "lucide-react";
import { useId, useRef, useState } from "react";
import { confirmUpload, requestUploadTicket } from "@/server/media/actions";
import type { UploadPurpose } from "@/server/media";
import { cn } from "@/lib/utils";
import { MediaImg } from "@/components/brand/media-image";
import { Spinner } from "@/components/ui/spinner";

/**
 * Uploads images straight to storage (Cloudinary, or the local store in development) using a
 * short-lived ticket from the server, then asks the server to verify each result
 * (ARCHITECTURE §13). Used for product photos, content images, and customers' reference photos.
 *
 * `value` holds verified image references; the parent form owns it.
 * Private purposes ("inquiry", "cart-reference") cannot be shown through the public image
 * loader, so freshly uploaded ones are previewed with a short-lived URL from the server.
 */

export type UploaderImage = {
  provider: "cloudinary" | "local";
  publicId: string;
  width: number;
  height: number;
  alt?: string;
  dominantColour?: string;
  focusY?: number;
};

type Props<T extends UploaderImage> = {
  purpose: UploadPurpose;
  value: T[];
  onChange: (next: T[]) => void;
  /** Most images allowed. */
  max?: number;
  /** Show a description field under each image (staff images need alt text). */
  withAlt?: boolean;
  /** Show a vertical-focus control, for images that will be cropped square. */
  withFocus?: boolean;
  /** Allow reordering; the first image is the main one. */
  sortable?: boolean;
  label?: string;
  hint?: string;
  disabled?: boolean;
  className?: string;
};

const PRIVATE: UploadPurpose[] = ["inquiry", "cart-reference"];
const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif";

export function ImageUploader<T extends UploaderImage>({ purpose, value, onChange, max = 8, withAlt = false, withFocus = false, sortable = false, label, hint, disabled, className }: Props<T>) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const isPrivate = PRIVATE.includes(purpose);
  const remaining = max - value.length;

  async function uploadOne(file: File): Promise<T | string> {
    if (!ACCEPT.split(",").includes(file.type) && !/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) return `${file.name}: please choose a JPEG, PNG or WebP image.`;
    const ticket = await requestUploadTicket({ purpose });
    if (!ticket.ok) return ticket.message;
    if (file.size > ticket.data.maxBytes) return `${file.name} is too large. The limit is ${Math.round(ticket.data.maxBytes / (1024 * 1024))} MB.`;

    const body = new FormData();
    for (const [key, fieldValue] of Object.entries(ticket.data.fields)) body.append(key, fieldValue);
    body.append("file", file);
    let response: Response;
    try {
      response = await fetch(ticket.data.url, { method: "POST", body });
    } catch {
      return `${file.name}: the upload was interrupted. Please try again.`;
    }
    const payload = (await response.json().catch(() => null)) as (Record<string, unknown> & { error?: { message?: string } }) | null;
    if (!response.ok || !payload) return payload?.error?.message ?? `${file.name}: the upload failed. Please try again.`;

    const confirmed = await confirmUpload({ purpose, response: payload as never });
    if (!confirmed.ok) return confirmed.message;
    const { previewUrl, ...image } = confirmed.data;
    if (previewUrl) setPreviews((current) => ({ ...current, [image.publicId]: previewUrl }));
    return (withAlt ? { ...image, alt: "" } : image) as T;
  }

  async function onFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);
    const chosen = [...files].slice(0, Math.max(0, remaining));
    if (files.length > chosen.length) setError(`You can add up to ${max} image${max === 1 ? "" : "s"}.`);
    setUploading(chosen.length);
    const added: T[] = [];
    for (const file of chosen) {
      // One at a time: kinder to slow connections, and errors are easier to report.
      const result = await uploadOne(file);
      if (typeof result === "string") setError(result);
      else added.push(result);
      setUploading((count) => count - 1);
    }
    if (added.length) onChange([...value, ...added]);
    if (input.current) input.current.value = "";
  }

  const move = (index: number, by: number) => {
    const next = [...value];
    const target = index + by;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target]!, next[index]!];
    onChange(next);
  };
  const patch = (index: number, changes: Partial<UploaderImage>) => onChange(value.map((image, position) => (position === index ? { ...image, ...changes } : image)));

  return (
    <div className={className}>
      {label ? (
        <p id={`${id}-label`} className="text-sm font-medium text-espresso [html:has([data-theme=noir])_&]:text-fg-80">
          {label}
        </p>
      ) : null}
      {hint ? <p className="mt-0.5 text-sm text-muted">{hint}</p> : null}

      <ul className={cn("mt-2 grid gap-3", withAlt || withFocus ? "grid-cols-1 2xs:grid-cols-2 md:grid-cols-3" : "grid-cols-2 xs:grid-cols-3 sm:grid-cols-4")} aria-labelledby={label ? `${id}-label` : undefined}>
        {value.map((image, index) => (
          <li key={image.publicId} className="flex flex-col gap-2">
            <div className="relative aspect-square overflow-hidden rounded-control border border-line bg-blush">
              {isPrivate ? (
                previews[image.publicId] ? (
                  <img src={previews[image.publicId]} alt="" className="absolute inset-0 size-full object-cover" />
                ) : (
                  <div className="absolute inset-0 grid place-items-center p-2 text-center text-xs text-cocoa [html:has([data-theme=noir])_&]:text-sm">Image attached</div>
                )
              ) : (
                <MediaImg image={{ ...image, alt: image.alt ?? "" }} sizes="200px" fill alt="" />
              )}
              {sortable && index === 0 ? <span className="absolute left-1.5 top-1.5 rounded-full bg-deep/80 px-2 py-0.5 text-[0.6875rem] font-medium text-ivory [html:has([data-theme=noir])_&]:bg-noir/80 [html:has([data-theme=noir])_&]:text-sm [html:has([data-theme=noir])_&]:text-fg">Main</span> : null}
              {/* Noir: the round buttons carry a hairline, as a dark disc on the dark tile has no edge there. */}
              <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1">
                {sortable ? (
                  <span className="flex gap-1">
                    <button type="button" onClick={() => move(index, -1)} disabled={disabled || index === 0} aria-label="Move earlier" className="grid size-8 place-items-center rounded-full bg-white/95 text-espresso shadow-card disabled:opacity-40 [html:has([data-theme=noir])_&]:shadow-[inset_0_0_0_1px_var(--color-hair-16)]">
                      <ArrowLeft className="size-3.5" />
                    </button>
                    <button type="button" onClick={() => move(index, 1)} disabled={disabled || index === value.length - 1} aria-label="Move later" className="grid size-8 place-items-center rounded-full bg-white/95 text-espresso shadow-card disabled:opacity-40 [html:has([data-theme=noir])_&]:shadow-[inset_0_0_0_1px_var(--color-hair-16)]">
                      <ArrowRight className="size-3.5" />
                    </button>
                  </span>
                ) : (
                  <span />
                )}
                <button type="button" onClick={() => onChange(value.filter((_, position) => position !== index))} disabled={disabled} aria-label={`Remove image ${index + 1}`} className="relative grid size-8 place-items-center rounded-full bg-white/95 text-danger shadow-card after:absolute after:-inset-1.5 [html:has([data-theme=noir])_&]:shadow-[inset_0_0_0_1px_var(--color-hair-16)]">
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </div>
            {withAlt ? (
              <label className="flex flex-col gap-1 text-xs font-medium text-cocoa [html:has([data-theme=noir])_&]:text-sm">
                Describe this photo
                <input
                  type="text"
                  value={image.alt ?? ""}
                  maxLength={200}
                  disabled={disabled}
                  onChange={(event) => patch(index, { alt: event.target.value })}
                  placeholder="What does it show?"
                  className="min-h-10 rounded-control border border-line-strong bg-white px-3 text-base font-normal text-espresso [html:has([data-theme=noir])_&]:min-h-12 [html:has([data-theme=noir])_&]:bg-noir-sunken [html:has([data-theme=noir])_&]:bg-clip-padding"
                />
              </label>
            ) : null}
            {withFocus ? (
              <label className="flex flex-col gap-1 text-xs font-medium text-cocoa [html:has([data-theme=noir])_&]:text-sm">
                Crop focus: {image.focusY === undefined || image.focusY === 50 ? "centre" : image.focusY < 50 ? "towards top" : "towards bottom"}
                <input type="range" min={0} max={100} step={5} value={image.focusY ?? 50} disabled={disabled} onChange={(event) => patch(index, { focusY: Number(event.target.value) })} className="accent-[var(--color-espresso)] [html:has([data-theme=noir])_&]:accent-gold-bright" />
              </label>
            ) : null}
          </li>
        ))}

        {remaining > 0 ? (
          <li>
            <label
              htmlFor={id}
              className={cn(
                "flex aspect-square cursor-pointer flex-col items-center justify-center gap-1.5 rounded-control border border-dashed border-line-strong bg-white p-2 text-center text-sm font-medium text-cocoa transition-colors hover:border-espresso hover:text-espresso",
                "focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-champagne-ink",
                // Noir: the sunken fill of the other form controls.
                "[html:has([data-theme=noir])_&]:bg-noir-sunken [html:has([data-theme=noir])_&]:bg-clip-padding",
                (disabled || uploading > 0) && "pointer-events-none opacity-60",
              )}
            >
              {uploading > 0 ? <Spinner className="size-5" label="Uploading" /> : <ImagePlus className="size-5" aria-hidden />}
              <span>{uploading > 0 ? `Uploading ${uploading}…` : value.length ? "Add another" : "Add photos"}</span>
              <input ref={input} id={id} type="file" accept={ACCEPT} multiple={max > 1} disabled={disabled || uploading > 0} onChange={(event) => void onFiles(event.target.files)} className="sr-only" />
            </label>
          </li>
        ) : null}
      </ul>

      {error ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
