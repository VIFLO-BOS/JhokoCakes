/**
 * The internal note that the first seeds put at the top of each starter policy's body. It speaks to
 * staff, not visitors, so it is never shown on the site: the public renderer (`PolicyBody`) and the
 * policy editor leave that paragraph out, and the editor shows its own notice for as long as the live
 * policy is still the starter template (`isDraftTemplate`). Publishing from the editor clears the flag.
 * Isomorphic: no imports.
 */
export const STARTER_POLICY_NOTE =
  "This page is a starting template. Review it with the business owner (and a legal adviser where appropriate) and publish your own wording before launch.";

/** The policy text without the starter note paragraph, wherever it sits; returned unchanged when it has none. */
export function withoutStarterNote(body: string): string {
  const blocks = body.replace(/\r\n?/g, "\n").split(/\n[ \t]*\n/);
  const kept = blocks.filter((block) => block.replace(/\s+/g, " ").trim() !== STARTER_POLICY_NOTE);
  return kept.length === blocks.length ? body : kept.join("\n\n").trim();
}
