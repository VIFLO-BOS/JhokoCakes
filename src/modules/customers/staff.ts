import "server-only";
import { Prisma } from "@prisma/client";
import { dbDateToDateKey } from "@/lib/dates";
import { prisma } from "@/server/db/prisma";
import { col } from "@/server/db/mongo";
import { STAFF_ROLES } from "@/server/auth/permissions";
import type { Paginated } from "@/modules/catalog/types";
import { getProfilesByUserIds, type Address } from "@/modules/customers";
import type { OrderPaymentStatusValue, OrderStatusValue } from "@/modules/orders";

/**
 * Read-only customer queries for the staff dashboard (ARCHITECTURE §6.5, §12.4). Accounts and order
 * figures come from PostgreSQL in one query per page; phones, addresses and notes from the MongoDB
 * profile. Nothing here creates or changes a profile.
 */

export const CUSTOMER_SORTS = ["newest", "oldest", "name", "orders", "spent", "recent"] as const;
export type CustomerSort = (typeof CUSTOMER_SORTS)[number];

const ORDER_BY: Record<CustomerSort, Prisma.Sql> = {
  newest: Prisma.sql`u."createdAt" DESC, u.id`,
  oldest: Prisma.sql`u."createdAt" ASC, u.id`,
  name: Prisma.sql`lower(u.name) ASC, u.id`,
  orders: Prisma.sql`COALESCE(o.paid_orders, 0) DESC, o.last_order DESC NULLS LAST, u.id`,
  spent: Prisma.sql`COALESCE(o.spent, 0) DESC, u.id`,
  recent: Prisma.sql`o.last_order DESC NULLS LAST, u.id`,
};

export type CustomerListRow = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  banned: boolean;
  joinedAt: Date;
  /** E.164: from the profile, or else from their latest order. */
  phone: string | null;
  /** Orders with money received on them. */
  paidOrders: number;
  /** Money received on their orders, less refunds, in kobo. */
  spent: number;
  /** Their most recent order of any kind. */
  lastOrderAt: Date | null;
};

/** A plausible Better Auth account id. Anything else is not looked up at all. */
export function isAccountId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(value);
}

function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, "\\$&");
}

/** Customer accounts (never staff) with their order figures, searched by name, email or phone. */
export async function listCustomersForStaff(filters: { query?: string; sort?: CustomerSort; page?: number; pageSize?: number } = {}): Promise<Paginated<CustomerListRow>> {
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 25));
  const page = Math.max(1, filters.page ?? 1);
  const sort = filters.sort ?? "newest";

  const conditions: Prisma.Sql[] = [Prisma.sql`COALESCE(u.role, 'customer') NOT IN (${Prisma.join([...STAFF_ROLES])})`];
  const query = filters.query?.trim().slice(0, 80) ?? "";
  if (query) {
    const like = `%${escapeLike(query)}%`;
    const matches: Prisma.Sql[] = [Prisma.sql`u.name ILIKE ${like}`, Prisma.sql`u.email ILIKE ${like}`];
    // Phones are stored as E.164 ("+2348031234567"): match on the digits after the country code or trunk 0.
    const digits = query.replace(/\D/g, "").replace(/^(234|0)/, "");
    if (digits.length >= 4 && /^[\d\s()+-]+$/.test(query)) {
      const profiles = await (await col("customerProfiles")).find({ phone: { $regex: digits } }, { projection: { userId: 1 } }).limit(500).toArray();
      const ids = profiles.map((profile) => profile.userId).filter(isAccountId);
      if (ids.length) matches.push(Prisma.sql`u.id IN (${Prisma.join(ids)})`);
      matches.push(Prisma.sql`EXISTS (SELECT 1 FROM orders p WHERE p."userId" = u.id AND p."customerPhone" LIKE ${`%${digits}%`})`);
    }
    conditions.push(Prisma.sql`(${Prisma.join(matches, " OR ")})`);
  }
  const where = Prisma.join(conditions, " AND ");

  const [rows, counted] = await Promise.all([
    prisma.$queryRaw<
      { id: string; name: string; email: string; emailVerified: boolean; banned: boolean | null; createdAt: Date; paidOrders: number; spent: bigint; lastOrderAt: Date | null; lastPhone: string | null }[]
    >`
      SELECT u.id, u.name, u.email, u."emailVerified", u.banned, u."createdAt",
             COALESCE(o.paid_orders, 0)::int AS "paidOrders",
             COALESCE(o.spent, 0)::bigint AS "spent",
             o.last_order AS "lastOrderAt",
             o.last_phone AS "lastPhone"
      FROM "user" u
      LEFT JOIN (
        SELECT "userId",
               COUNT(*) FILTER (WHERE "amountPaid" > 0) AS paid_orders,
               SUM("amountPaid" - "amountRefunded") FILTER (WHERE "amountPaid" > 0) AS spent,
               MAX("placedAt") AS last_order,
               (ARRAY_AGG("customerPhone" ORDER BY "placedAt" DESC))[1] AS last_phone
        FROM orders
        WHERE "userId" IS NOT NULL
        GROUP BY "userId"
      ) o ON o."userId" = u.id
      WHERE ${where}
      ORDER BY ${ORDER_BY[sort]}
      LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}
    `,
    prisma.$queryRaw<{ total: number }[]>`SELECT COUNT(*)::int AS total FROM "user" u WHERE ${where}`,
  ]);

  const profiles = await getProfilesByUserIds(rows.map((row) => row.id));
  const total = counted[0]?.total ?? 0;
  return {
    items: rows.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      emailVerified: row.emailVerified,
      banned: row.banned === true,
      joinedAt: row.createdAt,
      phone: profiles.get(row.id)?.phone ?? row.lastPhone ?? null,
      paidOrders: row.paidOrders,
      spent: Number(row.spent),
      lastOrderAt: row.lastOrderAt,
    })),
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export type AdminNoteView = { id: string; text: string; authorId: string; authorName: string; createdAt: Date };

export type StaffCustomerDetail = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  banned: boolean;
  joinedAt: Date;
  /** From the profile; null when they have not saved one. */
  phone: string | null;
  /** The phone given on their latest order, shown when the profile has none. */
  lastOrderPhone: string | null;
  marketingOptIn: boolean;
  /** Default address first. */
  addresses: Address[];
  /** Newest first. Never shown to the customer. */
  notes: AdminNoteView[];
  stats: {
    /** Every order placed with the account, paid or not. */
    orderCount: number;
    /** Orders with money received on them. */
    paidOrders: number;
    /** Money received on their orders, less refunds. */
    spent: number;
    lastOrderAt: Date | null;
    firstOrderAt: Date | null;
  };
};

/** A customer account with its profile and order figures. Null for staff accounts and unknown ids. */
export async function getCustomerForStaff(userId: string): Promise<StaffCustomerDetail | null> {
  if (!isAccountId(userId)) return null;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, emailVerified: true, banned: true, role: true, createdAt: true } });
  if (!user || (STAFF_ROLES as readonly string[]).includes(user.role ?? "customer")) return null;

  const [profiles, all, paid, latest] = await Promise.all([
    getProfilesByUserIds([userId]),
    prisma.order.aggregate({ where: { userId }, _count: { _all: true }, _max: { placedAt: true }, _min: { placedAt: true } }),
    prisma.order.aggregate({ where: { userId, amountPaid: { gt: 0 } }, _count: { _all: true }, _sum: { amountPaid: true, amountRefunded: true } }),
    prisma.order.findFirst({ where: { userId }, orderBy: { placedAt: "desc" }, select: { customerPhone: true } }),
  ]);
  const profile = profiles.get(userId);

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
    banned: user.banned === true,
    joinedAt: user.createdAt,
    phone: profile?.phone ?? null,
    lastOrderPhone: latest?.customerPhone ?? null,
    marketingOptIn: profile?.marketingOptIn ?? false,
    addresses: [...(profile?.addresses ?? [])].sort((a, b) => Number(b.isDefault) - Number(a.isDefault)),
    notes: [...(profile?.adminNotes ?? [])].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    stats: {
      orderCount: all._count._all,
      paidOrders: paid._count._all,
      spent: (paid._sum.amountPaid ?? 0) - (paid._sum.amountRefunded ?? 0),
      lastOrderAt: all._max.placedAt,
      firstOrderAt: all._min.placedAt,
    },
  };
}

export type CustomerOrderRow = {
  id: string;
  orderNumber: string;
  status: OrderStatusValue;
  paymentStatus: OrderPaymentStatusValue;
  fulfilmentMethod: "DELIVERY" | "PICKUP";
  total: number;
  amountPaid: number;
  amountRefunded: number;
  placedAt: Date;
  scheduledDate: string;
  itemCount: number;
};

/** Every order placed with an account, newest first, for the staff customer page. */
export async function listCustomerOrdersForStaff(userId: string, options: { page?: number; pageSize?: number } = {}): Promise<Paginated<CustomerOrderRow>> {
  const pageSize = Math.min(50, Math.max(1, options.pageSize ?? 10));
  const page = Math.max(1, options.page ?? 1);
  if (!isAccountId(userId)) return { items: [], total: 0, page, pageSize, pageCount: 1 };
  const [rows, total] = await Promise.all([
    prisma.order.findMany({
      where: { userId },
      orderBy: { placedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        orderNumber: true,
        status: true,
        paymentStatus: true,
        fulfilmentMethod: true,
        total: true,
        amountPaid: true,
        amountRefunded: true,
        placedAt: true,
        scheduledDate: true,
        items: { select: { quantity: true } },
      },
    }),
    prisma.order.count({ where: { userId } }),
  ]);
  return {
    items: rows.map((row) => ({
      id: row.id,
      orderNumber: row.orderNumber,
      status: row.status,
      paymentStatus: row.paymentStatus,
      fulfilmentMethod: row.fulfilmentMethod,
      total: row.total,
      amountPaid: row.amountPaid,
      amountRefunded: row.amountRefunded,
      placedAt: row.placedAt,
      scheduledDate: dbDateToDateKey(row.scheduledDate),
      itemCount: row.items.reduce((sum, item) => sum + item.quantity, 0),
    })),
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}
