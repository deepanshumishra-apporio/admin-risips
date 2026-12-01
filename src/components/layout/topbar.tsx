'use client';

import { Menu } from 'lucide-react';
import Link from 'next/link';

import { AccountMenu, type Account } from '@/components/layout/account-menu';
import { BrandLogo, BrandMark } from '@/components/layout/brand-mark';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';
import { useSidebar } from '@/components/layout/sidebar-state';
import { ThemeToggle } from '@/components/layout/theme-switcher';
import { NotificationBell } from '@/features/notifications/components/notification-bell';
import type { Permission } from '@/types/admin-api.types';
import { cn } from '@/utils/cn';

/** The top of the shell. Its left cell is the head of the sidebar — the
 *  logo — and tracks the sidebar's width, so the two read as one column; the
 *  rest is the breadcrumb, the theme switch, alerts and the signed-in admin. */
export function Topbar({ account, permissions }: { account: Account; permissions: Permission[] }): React.JSX.Element {
  const { collapsed, setDrawer } = useSidebar();

  return (
    <header className="sticky top-0 z-40 flex h-[var(--shell-header)] items-stretch bg-chrome">
      <div
        className={cn(
          'hidden w-[var(--shell-sidebar)] shrink-0 items-center border-r border-line bg-chrome transition-[width] duration-200 lg:flex',
          collapsed ? 'justify-center px-2' : 'px-4',
        )}
      >
        <Link href="/" aria-label="RiSips admin home" className="flex flex-col items-start justify-center gap-0.5">
          {collapsed ? <BrandMark size={28} tone="theme" /> : <BrandLogo height={22} tone="theme" />}
          {collapsed ? null : <span className="pl-0.5 text-[10.5px] font-medium tracking-[0.04em] text-ink-muted">MFD Admin</span>}
        </Link>
      </div>

      <div className="flex min-w-0 flex-1 items-center gap-4 border-b border-line px-5">
        {/* Below 1024px the menu is a drawer (PROD-ADM-022). */}
        <button
          type="button"
          onClick={() => setDrawer(true)}
          aria-label="Open menu"
          className="-ml-1.5 rounded-md p-1.5 text-ink-muted transition-colors hover:bg-surface-sunken hover:text-ink lg:hidden"
        >
          <Menu className="size-5" strokeWidth={1.9} />
        </button>
        <Breadcrumbs />

        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <ThemeToggle />
          <NotificationBell />
          <span className="mx-1 h-5 w-px bg-line" />
          <AccountMenu account={account} permissions={permissions} />
        </div>
      </div>
    </header>
  );
}
