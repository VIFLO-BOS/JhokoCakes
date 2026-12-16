import { describe, expect, it } from "vitest";
import { optionTemplateGroupSchema, productInputSchema } from "@/modules/catalog/types";
import { aboutContentSchema, announcementSchema, contactMessageInputSchema, contactMessageSubmissionSchema } from "@/modules/content/types";
import { choice, group, variant } from "../support/fixtures";

function messages(result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }): Record<string, string> {
  return Object.fromEntries((result.error?.issues ?? []).map((issue) => [issue.path.join("."), issue.message]));
}

describe("option template rules", () => {
  it("accepts a choice option with an available choice and sensible limits", () => {
    const result = optionTemplateGroupSchema.safeParse(group({ id: "extras", kind: "multi", min: 1, max: 2, choices: [choice("candles"), choice("topper")] }));
    expect(result.success).toBe(true);
  });

  it("refuses a choice option with no available choices, as the product editor does", () => {
    for (const kind of ["single", "multi", "colour"] as const) {
      expect(messages(optionTemplateGroupSchema.safeParse(group({ id: "flavour", kind, choices: [] })))).toEqual({ choices: "Add at least one choice" });
      expect(messages(optionTemplateGroupSchema.safeParse(group({ id: "flavour", kind, choices: [choice("vanilla", 0, { isActive: false })] })))).toEqual({ choices: "Add at least one choice" });
    }
  });

  it("does not ask for choices on kinds that have none", () => {
    expect(optionTemplateGroupSchema.safeParse(group({ id: "message", kind: "text", maxLength: 40 })).success).toBe(true);
  });

  it("refuses a minimum above the maximum", () => {
    const result = optionTemplateGroupSchema.safeParse(group({ id: "extras", kind: "multi", min: 3, max: 2, choices: [choice("candles")] }));
    expect(messages(result)).toEqual({ max: "Maximum must be at least the minimum" });
  });

  it("gives the product editor the same messages, at the group's place in the product", () => {
    const result = productInputSchema.safeParse({
      name: "Test cake",
      type: "cake",
      categoryId: "64b000000000000000000009",
      variants: [variant()],
      availability: {},
      optionGroups: [group({ id: "flavour", kind: "single", choices: [] }), group({ id: "extras", kind: "multi", min: 3, max: 2, choices: [choice("candles")] })],
    });
    expect(messages(result)).toEqual({ "optionGroups.0.choices": "Add at least one choice", "optionGroups.1.max": "Maximum must be at least the minimum" });
  });
});

describe("contact form honeypot", () => {
  const message = { name: "Ada Obi", email: "ada@example.test", message: "Do you deliver to Lekki on Sundays?" };

  it("lets a filled honeypot through on the server so the message can be dropped silently", () => {
    const result = contactMessageSubmissionSchema.safeParse({ ...message, company: "Acme Ltd" });
    expect(result.success).toBe(true);
    expect(result.data?.company).toBeTruthy();
    expect(contactMessageSubmissionSchema.safeParse({ ...message, company: 42 }).data?.company).toBeTruthy();
  });

  it("treats a missing or empty honeypot as a real visitor", () => {
    expect(contactMessageSubmissionSchema.parse(message).company).toBe("");
    expect(contactMessageSubmissionSchema.parse({ ...message, company: "" }).company).toBe("");
  });

  it("still checks the visible fields", () => {
    expect(contactMessageSubmissionSchema.safeParse({ ...message, company: "Acme Ltd", message: "Hi" }).success).toBe(false);
  });

  it("keeps the browser schema strict, so a person whose autofill filled the field is told", () => {
    expect(contactMessageInputSchema.safeParse({ ...message, company: "Acme Ltd" }).success).toBe(false);
  });
});

describe("content text limits", () => {
  it("explain an over-long field in plain words", () => {
    const result = aboutContentSchema.safeParse({ heading: "x".repeat(141), story: "x".repeat(5001) });
    expect(messages(result)).toEqual({ heading: "Keep this to 140 characters or fewer.", story: "Keep this to 5,000 characters or fewer." });
  });
});

describe("announcement link", () => {
  it("accepts no link, a page on this site, or a secure link", () => {
    for (const href of ["", "/delivery", "/shop?sort=newest", "https://wa.me/2348031234567", "HTTPS://example.com"]) {
      expect(announcementSchema.safeParse({ enabled: true, text: "Orders for 24 December close on the 20th", href }).success, href).toBe(true);
    }
  });

  it("refuses links that would break or go nowhere safe", () => {
    for (const href of ["shop", "//evil.example", "http://example.com", "javascript:alert(1)"]) {
      expect(messages(announcementSchema.safeParse({ enabled: true, text: "Notice", href })), href).toEqual({ href: "Start with / for a page on this site, or https:// for another website." });
    }
  });
});
