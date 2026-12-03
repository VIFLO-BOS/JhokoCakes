import Link from "next/link";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/data/empty-state";
import { cn } from "@/lib/utils";

export interface TableColumn<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  align?: "left" | "right";
  /** The column that names the row: the card title on small screens, and the link when `rowHref` is given. */
  primary?: boolean;
  /** Leave this column out of the small-screen cards. */
  hideOnMobile?: boolean;
  /** Classes for the table cell (from 768px), e.g. a width. */
  className?: string;
}

export interface ResponsiveTableProps<T> {
  rows: readonly T[];
  columns: readonly TableColumn<T>[];
  rowKey: (row: T) => string;
  /** Makes the whole row (and card) a link to this address. */
  rowHref?: (row: T) => string;
  /** Describes the table to screen readers; not shown. */
  caption: string;
  /** Shown instead of the table when there are no rows. */
  empty?: ReactNode;
}

/** Buttons and links in other cells sit above the row's stretched link so they stay usable. */
const aboveRowLink = "[&_a]:relative [&_a]:z-10 [&_button]:relative [&_button]:z-10 [&_input]:relative [&_input]:z-10 [&_select]:relative [&_select]:z-10";

/**
 * A real table from 768px up; below that, one card per row with its values as a labelled list.
 *
 * With `rowHref`, the primary cell holds a real link whose hit area is stretched over the row.
 * In the table the stretch is anchored to the cell rather than the `<tr>` (rows are not a dependable
 * containing block in every browser) and clipped by the wrapper, so it can never widen the scroll area.
 */
export function ResponsiveTable<T>({ rows, columns, rowKey, rowHref, caption, empty }: ResponsiveTableProps<T>) {
  if (rows.length === 0) return <>{empty ?? <EmptyState title="Nothing to show yet" />}</>;

  const primary = columns.find((column) => column.primary) ?? columns[0];
  const details = columns.filter((column) => column !== primary && !column.hideOnMobile);

  return (
    <>
      <div className="hidden overflow-x-auto rounded-panel border border-line bg-white md:block">
        <div className="w-fit min-w-full overflow-x-clip">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">{caption}</caption>
            <thead>
              <tr className="border-b border-line">
                {columns.map((column) => (
                  <th
                    key={column.key}
                    scope="col"
                    className={`text-eyebrow ${cn("px-4 py-3 whitespace-nowrap text-muted", column.align === "right" ? "text-right" : "text-left")}`}
                  >
                    {column.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const href = rowHref?.(row);
                return (
                  <tr key={rowKey(row)} className={cn("border-b border-line last:border-b-0", href && "transition-colors duration-150 ease-brand hover:bg-ivory")}>
                    {columns.map((column) => {
                      const linked = href !== undefined && column === primary;
                      return (
                        <td
                          key={column.key}
                          className={cn(
                            "px-4 py-3 align-middle break-anywhere",
                            column.align === "right" ? "text-right" : "text-left",
                            linked ? "relative" : href !== undefined && aboveRowLink,
                            column.className,
                          )}
                        >
                          {linked ? (
                            <Link href={href} className="font-medium text-espresso underline-offset-4 after:absolute after:inset-y-0 after:-inset-x-[200vw] hover:underline">
                              {column.cell(row)}
                            </Link>
                          ) : (
                            column.cell(row)
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <ul aria-label={caption} className="grid min-w-0 gap-3 md:hidden">
        {rows.map((row) => {
          const href = rowHref?.(row);
          return (
            <li key={rowKey(row)} className="relative min-w-0 rounded-panel border border-line bg-white p-4">
              {primary ? (
                <div className="font-semibold break-anywhere text-espresso">
                  {href !== undefined ? (
                    <Link href={href} className="after:absolute after:inset-0 after:rounded-panel">
                      {primary.cell(row)}
                    </Link>
                  ) : (
                    primary.cell(row)
                  )}
                </div>
              ) : null}
              {details.length > 0 ? (
                <dl className="mt-3 grid min-w-0 gap-2 text-sm">
                  {details.map((column) => (
                    <div key={column.key} className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
                      <dt className="text-muted">{column.header}</dt>
                      <dd className={cn("ml-auto min-w-0 text-right break-anywhere", href !== undefined && aboveRowLink)}>{column.cell(row)}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </li>
          );
        })}
      </ul>
    </>
  );
}
