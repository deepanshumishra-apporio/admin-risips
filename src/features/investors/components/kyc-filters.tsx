'use client';

import { Search } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';

import { SelectInput, TextInput } from '@/components/ui/field';
import { cn } from '@/utils/cn';

export type FilterSelect = { key: string; label: string; choices: [string, string][] };

/** The search box and selects above a KYC queue (Pending KYC, KYC Rejections); each change goes into the URL, first page again. */
export function KycFilters({ selects, placeholder = 'Name, PAN, mobile' }: { selects: FilterSelect[]; placeholder?: string }): React.JSX.Element {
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
    const q = next.toString();
    start(() => router.replace(q ? `${path}?${q}` : path, { scroll: false }));
  };
  // search as you type, a moment after the last key
  useEffect(() => {
    if (search === (params.get('search') ?? '')) return;
    const t = setTimeout(() => go('search', search.trim()), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);
  return (
    <div className={cn('flex flex-wrap items-end gap-3 px-5 py-4 transition-opacity', pending && 'opacity-60')}>
      <label className="block min-w-[240px] flex-1">
        <span className="mb-1.5 block text-[12.5px] font-medium text-ink-soft">Search</span>
        <span className="relative block">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" />
          <TextInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder={placeholder} className="h-9.5 pl-9" />
        </span>
      </label>
      {selects.map((s) => (
        <label key={s.key} className="block min-w-[150px]">
          <span className="mb-1.5 block text-[12.5px] font-medium text-ink-soft">{s.label}</span>
          <SelectInput value={params.get(s.key) ?? ''} onChange={(e) => go(s.key, e.target.value)} className="h-9.5">
            {s.choices.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </SelectInput>
        </label>
      ))}
    </div>
  );
}
