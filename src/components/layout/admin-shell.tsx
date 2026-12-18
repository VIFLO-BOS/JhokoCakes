"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BadgePercent,
  Boxes,
  CakeSlice,
  CreditCard,
  ExternalLink,
  FileText,
  FolderTree,
  Inbox,
  LayoutDashboard,
  Menu,
  Package,
  Settings,
  ShieldCheck,
  ShoppingBasket,
  Star,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { cn, initials } from "@/lib/utils";
import { ROLE_LABELS, roleCan, type Permission, type Role } from "@/server/auth/permissions";
import { Logo } from "@/components/brand/logo";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

/**
 * Staff dashboard frame: a sidebar from `lg` up, a top bar with a menu sheet below it.
 * Links are filtered by the signed-in role for convenience only; every page and action
 * re-checks permission on the server.
 */

type NavItem = { label: string; href: string; icon: LucideIcon; permission: Permission; exact?: boolean; group: "Run the shop" | "Catalogue" | "Grow" | "Set up" };

export const ADMIN_NAV: NavItem[] = [
  { group: "Run the shop", label: "Overview", href: "/admin", icon: LayoutDashboard, permission: "dashboard:access", exact: true },
  { group: "Run the shop", label: "Orders", href: "/admin/orders", icon: Package, permission: "order:read" },
  { group: "Run the shop", label: "Custom orders", href: "/admin/custom-orders", icon: CakeSlice, permission: "inquiry:read" },
  { group: "Run the shop", label: "Payments", href: "/admin/payments", icon: CreditCard, permission: "payment:read" },
  { group: "Run the shop", label: "Customers", href: "/admin/customers", icon: Users, permission: "customer:read" },
  { group: "Run the shop", label: "Messages", href: "/admin/messages", icon: Inbox, permission: "message:read" },
  { group: "Catalogue", label: "Products", href: "/admin/products", icon: ShoppingBasket, permission: "catalog:read" },
  { group: "Catalogue", label: "Categories", href: "/admin/categories", icon: FolderTree, permission: "catalog:read" },
  { group: "Catalogue", label: "Inventory", href: "/admin/inventory", icon: Boxes, permission: "inventory:read" },
  { group: "Grow", label: "Promotions", href: "/admin/promotions", icon: BadgePercent, permission: "promotion:manage" },
  { group: "Grow", label: "Reviews", href: "/admin/reviews", icon: Star, permission: "review:moderate" },
  { group: "Grow", label: "Content", href: "/admin/content", icon: FileText, permission: "content:write" },
  { group: "Set up", label: "Settings", href: "/admin/settings", icon: Settings, permission: "settings:write" },
  { group: "Set up", label: "Team", href: "/admin/team", icon: UsersRound, permission: "team:manage" },
  { group: "Set up", label: "Security", href: "/admin/security", icon: ShieldCheck, permission: "dashboard:access" },
];

const GROUPS = ["Run the shop", "Catalogue", "Grow", "Set up"] as const;

type ShellUser = { name: string; email: string; role: Role };

function NavList({ role, pathname, badges, onNavigate }: { role: Role; pathname: string; badges: Record<string, number>; onNavigate?: () => void }) {
  const isActive = (item: NavItem) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));
  return (
    <div className="flex flex-col gap-5">
      {GROUPS.map((group) => {
        const items = ADMIN_NAV.filter((item) => item.group === group && roleCan(role, item.permission));
        if (items.length === 0) return null;
        return (
          <div key={group}>
            <p className="px-3 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-ivory/45">{group}</p>
            <ul className="mt-1.5 flex flex-col gap-0.5">
              {items.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={isActive(item) ? "page" : undefined}
                    className={cn(
                      "flex min-h-10 items-center gap-3 rounded-control px-3 text-[0.9375rem] font-medium transition-colors",
                      isActive(item) ? "bg-ivory/12 text-ivory" : "text-ivory/70 hover:bg-ivory/8 hover:text-ivory",
                    )}
                  >
                    <item.icon className="size-[1.125rem] shrink-0" strokeWidth={1.75} aria-hidden />
                    <span className="flex-1 truncate">{item.label}</span>
                    {badges[item.href] ? <span className="grid min-w-5 place-items-center rounded-full bg-champagne px-1.5 text-[0.6875rem] font-semibold leading-5 text-deep">{badges[item.href]}</span> : null}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

function UserBlock({ user }: { user: ShellUser }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-champagne text-sm font-semibold text-deep" aria-hidden>
        {initials(user.name)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-ivory">{user.name}</p>
        <p className="truncate text-xs text-ivory/55">{ROLE_LABELS[user.role].split(" (")[0]}</p>
      </div>
    </div>
  );
}

export function AdminShell({ user, badges = {}, children }: { user: ShellUser; badges?: Record<string, number>; children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  const footer = (
    <div className="flex flex-col gap-3 border-t border-ivory/12 p-4">
      <UserBlock user={user} />
      <div className="flex items-center justify-between gap-3">
        <Link href="/" target="_blank" className="inline-flex items-center gap-1.5 text-sm font-medium text-ivory/70 hover:text-ivory">
          View site <ExternalLink className="size-3.5" aria-hidden />
        </Link>
        <SignOutButton className="text-sm text-ivory/70 hover:text-ivory" />
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-ivory lg:pl-64">
      {/* Sidebar: large screens */}
      <aside className="on-dark fixed inset-y-0 left-0 hidden w-64 flex-col bg-deep lg:flex">
        <Link href="/admin" className="flex h-20 shrink-0 items-center px-6" aria-label="Dashboard home">
          <Logo tone="light" className="h-16" />
        </Link>
        <nav aria-label="Dashboard" className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
          <NavList role={user.role} pathname={pathname} badges={badges} />
        </nav>
        {footer}
      </aside>

      {/* Top bar: small screens */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-line bg-white/95 px-3 backdrop-blur-sm lg:hidden">
        <button type="button" onClick={() => setOpen(true)} aria-label="Open dashboard menu" aria-expanded={open} className="grid size-11 place-items-center rounded-full text-espresso hover:bg-ivory-deep">
          <Menu className="size-5" strokeWidth={1.75} />
        </button>
        <Link href="/admin" aria-label="Dashboard home" className="min-w-0">
          <Logo className="h-12" />
        </Link>
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-blush text-sm font-semibold text-espresso" title={user.name}>
          {initials(user.name)}
        </span>
      </header>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="on-dark flex flex-col border-0 bg-deep p-0 text-ivory">
          <SheetHeader className="px-6">
            <SheetTitle className="text-ivory">
              <Logo tone="light" className="h-16" />
            </SheetTitle>
            <SheetDescription className="sr-only">Dashboard navigation</SheetDescription>
          </SheetHeader>
          <nav aria-label="Dashboard" className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
            <NavList role={user.role} pathname={pathname} badges={badges} onNavigate={() => setOpen(false)} />
          </nav>
          {footer}
        </SheetContent>
      </Sheet>

      <main id="main" className="mx-auto w-full max-w-[90rem] px-3 py-6 sm:px-6 sm:py-8 lg:px-10">
        {children}
      </main>
    </div>
  );
}
