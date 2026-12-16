import { describe, expect, it } from "vitest";
import { DEFAULT_CONTENT } from "@/modules/content/defaults";
import { STARTER_POLICY_NOTE, withoutStarterNote } from "@/modules/content/policy-template";

const POLICY_KEYS = ["policy:privacy", "policy:terms", "policy:delivery", "policy:refunds"] as const;

describe("withoutStarterNote", () => {
  it("removes the note when it opens the text, as in the first seeded policies", () => {
    const body = `${STARTER_POLICY_NOTE}\n\n## What we collect\n\nYour name and email.`;
    expect(withoutStarterNote(body)).toBe("## What we collect\n\nYour name and email.");
  });

  it("removes the note wherever it sits, rewrapped, with Windows line endings", () => {
    const wrapped = STARTER_POLICY_NOTE.replace(" (and a legal", "\n(and a legal");
    const body = `## Orders\r\n\r\nPaid orders are confirmed.\r\n\r\n  ${wrapped}  \r\n\r\n## Prices\r\n\r\nIn naira.`;
    expect(withoutStarterNote(body)).toBe("## Orders\n\nPaid orders are confirmed.\n\n## Prices\n\nIn naira.");
  });

  it("leaves text without the note exactly as written", () => {
    const body = "## How it works\r\n\r\n\r\nChoose a date.\n\nThis page is a starting template, they said.";
    expect(withoutStarterNote(body)).toBe(body);
  });

  it("keeps a paragraph that only contains the note among other words", () => {
    const body = `Note: ${STARTER_POLICY_NOTE}`;
    expect(withoutStarterNote(body)).toBe(body);
  });

  it("returns empty text when the note is all there is", () => {
    expect(withoutStarterNote(`\n${STARTER_POLICY_NOTE}\n`)).toBe("");
  });
});

describe("starter policies", () => {
  it("are flagged as templates for staff and carry no internal note for visitors", () => {
    for (const key of POLICY_KEYS) {
      const policy = DEFAULT_CONTENT[key];
      expect(policy.isDraftTemplate).toBe(true);
      expect(policy.body).not.toContain("starting template");
      expect(withoutStarterNote(policy.body)).toBe(policy.body);
    }
  });
});
