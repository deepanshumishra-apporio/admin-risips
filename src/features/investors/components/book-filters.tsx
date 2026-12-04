'use client';

import { Search } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';

import { SelectInput, TextInput } from '@/components/ui/field';
import { cn } from '@/utils/cn';

/** The search box and the four selects above the Investors table; each change goes into the URL (first page again). */
export function BookFilters(): React.JSX.Element {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [search, setSearch] = useState(params.get('search') ?? '');
  const [pending, start] = useTransition();
  const go = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('page');
    start(() => router.replace(`${path}?${next.toString()}`, { scroll: false }));
  };
  // search as you type, a moment after the last key
  useEffect(() => {
    if (search === (params.get('search') ?? '')) return;
    const t = setTimeout(() => go('search', search.trim()), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);
  const select = (key: string, label: string, choices: [string, string][]) => (
    <label className="block min-w-[150px]">
      <span className="mb-1.5 block text-[12.5px] font-medium text-ink-soft">{label}</span>
      <SelectInput value={params.get(key) ?? ''} onChange={(e) => go(key, e.target.value)} className="h-9.5">
        {choices.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </SelectInput>
    </label>
  );
  return (
    <div className={cn('flex flex-wrap items-end gap-3 px-5 py-4 transition-opacity', pending && 'opacity-60')}>
      <label className="block min-w-[240px] flex-1">
        <span className="mb-1.5 block text-[12.5px] font-medium text-ink-soft">Search</span>
        <span className="relative block">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" />
          <TextInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, PAN, family" className="h-9.5 pl-9" />
        </span>
      </label>
      {select('kycState', 'KYC status', [['', 'All'], ['VERIFIED', 'Verified'], ['PENDING', 'Pending'], ['REJECTED', 'Rejected']])}
      {select('activity', 'Activity', [['', 'All'], ['active', 'Active'], ['inactive', 'Inactive']])}
      {select('aum', 'AUM', [['', 'All'], ['with', 'With AUM'], ['none', 'No AUM yet']])}
      {select('sort', 'Sort by', [['', 'Latest onboarded'], ['name', 'Name'], ['aum', 'AUM (high to low)']])}
    </div>
  );
}
