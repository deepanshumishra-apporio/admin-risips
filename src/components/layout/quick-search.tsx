'use client';

import { CornerDownLeft, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';

import { entriesFor, isGroup, type NavItem } from '@/components/layout/nav-items';
import { useSidebar } from '@/components/layout/sidebar-state';
import type { Permission } from '@/types/admin-api.types';
import { cn } from '@/utils/cn';

type Page = NavItem & { section: string | null };

/**
 * Quick search (Ctrl K, or the search box at the top of the menu): jump to any page this staff member can open, by
 * name. Only pages their role can see are listed, as in the menu.
 */
export function QuickSearch({ permissions }: { permissions: Permission[] }): React.JSX.Element | null {
  const { search, setSearch, setDrawer } = useSidebar();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  const pages = useMemo<Page[]>(
    () =>
      entriesFor(permissions).flatMap((entry): Page[] =>
        isGroup(entry) ? entry.children.map((c) => ({ ...c, section: entry.label })) : [{ ...entry, section: null }],
      ),
    [permissions],
  );
  const q = query.trim().toLowerCase();
  const matches = q ? pages.filter((p) => `${p.section ?? ''} ${p.label}`.toLowerCase().includes(q)) : pages;

  useEffect(() => {
    if (!search) return;
    setQuery('');
    setActive(0);
    input.current?.focus();
  }, [search]);

  if (!search) return null;

  const go = (page: Page | undefined): void => {
    if (!page) return;
    setSearch(false);
    setDrawer(false);
    router.push(page.href);
  };

  const onKeyDown = (event: React.KeyboardEvent): void => {
    if (event.key === 'Escape') setSearch(false);
    else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((i) => Math.min(i + 1, matches.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      go(matches[active]);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center p-4 pt-[12vh]">
      <button type="button" aria-label="Close quick search" onClick={() => setSearch(false)} className="absolute inset-0 bg-navy/35 backdrop-blur-[2px]" />
      <div role="dialog" aria-modal="true" aria-label="Quick search" className="relative w-full max-w-[480px] overflow-hidden rounded-xl border border-line bg-surface shadow-2xl">
        <div className="flex items-center gap-2.5 border-b border-line px-3.5">
          <Search className="size-4 shrink-0 text-ink-muted" />
          <input
            ref={input}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Go to a page..."
            aria-label="Search pages"
            className="h-12 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-muted"
          />
          <kbd className="rounded border border-line-strong px-1.5 py-0.5 text-[10.5px] font-medium text-ink-muted">Esc</kbd>
        </div>
        <ul className="scrollbar-thin max-h-[320px] overflow-y-auto p-1.5">
          {matches.length ? (
            matches.map((page, i) => (
              <li key={page.href}>
                <button
                  type="button"
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(page)}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13.5px]',
                    i === active ? 'bg-brand-soft text-brand-deep' : 'text-ink-soft',
                  )}
                >
                  <page.icon className="size-4 shrink-0 text-ink-muted" strokeWidth={1.9} />
                  <span className="flex-1 truncate">
                    {page.section ? <span className="text-ink-muted">{page.section} › </span> : null}
                    {page.label}
                  </span>
                  {i === active ? <CornerDownLeft className="size-3.5 text-ink-muted" /> : null}
                </button>
              </li>
            ))
          ) : (
            <li className="px-2.5 py-6 text-center text-[13px] text-ink-muted">No page matches “{query.trim()}”.</li>
          )}
        </ul>
      </div>
    </div>
  );
}
