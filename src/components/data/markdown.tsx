import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * A deliberately small Markdown renderer for policy and content pages.
 *
 * Supported: `#` / `##` / `###` headings (rendered as h2 / h3 / h4, since the page owns the h1), paragraphs,
 * `-` or `*` bullet lists, `1.` numbered lists, `**bold**`, `*italic*` and `[text](url)` links.
 *
 * Safe by construction: the source is only ever turned into React elements and text nodes, so any HTML in
 * it shows as literal text. A link is kept only when its address starts with `/`, `https://`, `http://`,
 * `mailto:` or `tel:`; anything else (`javascript:`, `data:`, `//host`) is shown as plain text.
 */

type Block =
  | { type: "heading"; level: 1 | 2 | 3; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; ordered: boolean; items: string[] };

const HEADING = /^(#{1,3})\s+(.+?)\s*#*$/;
const BULLET = /^\s*[-*]\s+(.*)$/;
const NUMBERED = /^\s*\d{1,9}[.)]\s+(.*)$/;

function parseBlocks(source: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;

  const closeParagraph = () => {
    if (paragraph.length > 0) blocks.push({ type: "paragraph", text: paragraph.join(" ") });
    paragraph = [];
  };
  const closeList = () => {
    if (list) blocks.push({ type: "list", ...list });
    list = null;
  };

  for (const rawLine of source.replace(/\r\n?/g, "\n").split("\n")) {
    const line = rawLine.trimEnd();

    if (line.trim() === "") {
      closeParagraph();
      closeList();
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      closeParagraph();
      closeList();
      const level = (heading[1] ?? "#").length as 1 | 2 | 3;
      blocks.push({ type: "heading", level, text: heading[2] ?? "" });
      continue;
    }

    const bullet = BULLET.exec(line);
    const numbered = bullet ? null : NUMBERED.exec(line);
    if (bullet || numbered) {
      closeParagraph();
      const ordered = numbered !== null;
      if (list && list.ordered !== ordered) closeList();
      list ??= { ordered, items: [] };
      list.items.push((bullet ?? numbered)?.[1] ?? "");
      continue;
    }

    // An indented line directly under a list item continues that item.
    if (list && /^\s+/.test(rawLine)) {
      const last = list.items.length - 1;
      list.items[last] = `${list.items[last] ?? ""} ${line.trim()}`;
      continue;
    }

    closeList();
    paragraph.push(line.trim());
  }

  closeParagraph();
  closeList();
  return blocks;
}

/** A link, bold, or italic span. Emphasis must start and end on a non-space character, so "2 * 3" stays as typed. */
const INLINE = /\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*(\S(?:.*?\S)?)\*\*|\*(\S(?:.*?\S)?)\*/g;

const SAFE_EXTERNAL = /^(https?:\/\/|mailto:|tel:)/i;

const linkClasses = "font-medium text-espresso underline decoration-line-strong underline-offset-4 transition-colors duration-150 ease-brand hover:decoration-espresso";

function linkKind(url: string): "internal" | "external" | null {
  if (url.startsWith("/")) return /^\/[/\\]/.test(url) ? null : "internal";
  return SAFE_EXTERNAL.test(url) ? "external" : null;
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let cursor = 0;
  let index = 0;

  for (const match of text.matchAll(INLINE)) {
    const start = match.index;
    if (start > cursor) nodes.push(text.slice(cursor, start));
    const key = `${keyPrefix}-${index++}`;
    const [whole, linkText, url, bold, italic] = match;

    if (linkText !== undefined && url !== undefined) {
      const label = renderInline(linkText, key);
      const kind = linkKind(url);
      if (kind === "internal") {
        nodes.push(
          <Link key={key} href={url} className={linkClasses}>
            {label}
          </Link>,
        );
      } else if (kind === "external") {
        nodes.push(
          <a key={key} href={url} rel="noopener noreferrer" className={linkClasses}>
            {label}
          </a>,
        );
      } else {
        nodes.push(...label);
      }
    } else if (bold !== undefined) {
      nodes.push(
        <strong key={key} className="font-semibold text-espresso">
          {renderInline(bold, key)}
        </strong>,
      );
    } else if (italic !== undefined) {
      nodes.push(<em key={key}>{renderInline(italic, key)}</em>);
    }
    cursor = start + whole.length;
  }

  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes;
}

const HEADING_TAGS = { 1: "h2", 2: "h3", 3: "h4" } as const;
const HEADING_CLASSES = {
  1: "text-h3 mt-6 text-espresso first:mt-0",
  2: "text-title mt-4 text-espresso first:mt-0",
  3: "mt-2 font-semibold text-espresso first:mt-0",
} as const;

export interface MarkdownProps {
  source: string;
  className?: string;
}

export function Markdown({ source, className }: MarkdownProps) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-4 leading-relaxed break-words text-cocoa", className)}>
      {parseBlocks(source).map((block, index) => {
        const key = `block-${index}`;
        if (block.type === "heading") {
          const Tag = HEADING_TAGS[block.level];
          return (
            <Tag key={key} className={HEADING_CLASSES[block.level]}>
              {renderInline(block.text, key)}
            </Tag>
          );
        }
        if (block.type === "list") {
          const Tag = block.ordered ? "ol" : "ul";
          return (
            <Tag key={key} className={cn("flex flex-col gap-1.5 pl-5 marker:text-muted", block.ordered ? "list-decimal" : "list-disc")}>
              {block.items.map((item, itemIndex) => (
                <li key={`${key}-${itemIndex}`} className="pl-1">
                  {renderInline(item, `${key}-${itemIndex}`)}
                </li>
              ))}
            </Tag>
          );
        }
        return <p key={key}>{renderInline(block.text, key)}</p>;
      })}
    </div>
  );
}

export interface ParagraphsProps {
  text: string;
  className?: string;
}

/** Plain text split into paragraphs on blank lines. Single line breaks inside a paragraph are kept. */
export function Paragraphs({ text, className }: ParagraphsProps) {
  const paragraphs = text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  return (
    <div className={cn("flex min-w-0 flex-col gap-4 break-words", className)}>
      {paragraphs.map((paragraph, index) => (
        <p key={index} className="whitespace-pre-line">
          {paragraph}
        </p>
      ))}
    </div>
  );
}
