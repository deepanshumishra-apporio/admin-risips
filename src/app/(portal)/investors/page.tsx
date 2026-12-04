import { Download, Plus, RefreshCw } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { Badge, type BadgeTone } from '@/components/ui/badge';
import { NoAccess } from '@/components/ui/no-access';
import { CreatedModal } from '@/features/individuals/components/review';
import { BookFilters } from '@/features/investors/components/book-filters';
import { LegacyInvestorsView } from '@/features/investors/legacy-view';
import { getIndividual, getInvestorBook } from '@/lib/api/individuals';
import { hasPermission } from '@/lib/auth/session';
import type { BookKyc, BookType, IndividualDetail, InvestorBook, InvestorBookRow } from '@/types/admin-api.types';
import { cn } from '@/utils/cn';
import { formatCount, formatDate, formatDateTime, formatInrString } from '@/utils/format';

export const metadata: Metadata = { title: 'Investors · RiSips Admin' };

type Params = Record<string, string | string[] | undefined>;
type Props = { searchParams: Promise<Params> };

const PageSize = 10;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] ?? '' : v ?? '');
/** The funnel links (journey stage, KYC queues, stalled KYC, SIPs due, the older filters) open the detailed app list. */
const LegacyKeys = ['stage', 'kyc', 'type', 'stalled', 'sipDue', 'attention', 'q', 'cursor', 'show'];

const Tabs: { key: string; label: string; types: BookType[]; count: keyof InvestorBook['counts']; group?: boolean }[] = [
  { key: '', label: 'All investors', types: [], count: 'ALL' },
  { key: 'INDIVIDUAL', label: 'Individual', types: ['ADULT', 'MINOR'], count: 'INDIVIDUAL', group: true },
  { key: 'ADULT', label: 'Adult', types: ['ADULT'], count: 'ADULT' },
  { key: 'MINOR', label: 'Minor', types: ['MINOR'], count: 'MINOR' },
  { key: 'NON_INDIVIDUAL', label: 'Non-individual', types: ['HUF', 'CORPORATE'], count: 'NON_INDIVIDUAL', group: true },
  { key: 'HUF', label: 'HUF', types: ['HUF'], count: 'HUF' },
  { key: 'CORPORATE', label: 'Corporate', types: ['CORPORATE'], count: 'CORPORATE' },
];

const TypeBadge: Record<BookType, { label: string; tone: BadgeTone }> = {
  ADULT: { label: 'Individual (adult)', tone: 'brand' },
  MINOR: { label: 'Individual (minor)', tone: 'brand' },
  HUF: { label: 'HUF', tone: 'violet' },
  CORPORATE: { label: 'Corporate', tone: 'success' },
};
const KycBadge: Record<BookKyc, { label: string; tone: BadgeTone }> = {
  VERIFIED: { label: 'Verified', tone: 'success' },
  PENDING: { label: 'Pending', tone: 'warn' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
};

/** The page's own URL with some parameters changed (null removes one). */
function href(params: Params, change: Record<string, string | null>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (typeof v === 'string' && v && k !== 'created') q.set(k, v);
  for (const [k, v] of Object.entries(change)) {
    if (v) q.set(k, v);
    else q.delete(k);
  }
  const s = q.toString();
  return s ? `/investors?${s}` : '/investors';
}

function Tile({ label, value, caption, children }: { label: string; value: string; caption?: string; children?: React.ReactNode }): React.JSX.Element {
  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <p className="text-[12.5px] text-ink-muted">{label}</p>
      <p className="tabular mt-1.5 text-[22px] font-semibold text-ink">{value}</p>
      {caption ? <p className="mt-0.5 text-[12px] text-ink-muted">{caption}</p> : null}
      {children}
    </div>
  );
}

function Row({ r }: { r: InvestorBookRow }): React.JSX.Element {
  const t = TypeBadge[r.type];
  const k = KycBadge[r.kyc];
  return (
    <tr className="border-b border-line last:border-b-0 hover:bg-surface-sunken/60">
      <td className="px-4 py-3">
        <Link href={r.href} className="font-medium text-brand hover:underline">{r.name}</Link>
        {r.guardianName ? <p className="text-[12px] text-ink-muted">Guardian: {r.guardianName}</p> : null}
        {r.onboarding && r.source === 'NSE' ? <p className="text-[12px] text-ink-muted">Onboarding on NSE</p> : null}
      </td>
      <td className="px-4 py-3"><Badge tone={t.tone}>{t.label}</Badge></td>
      <td className="tabular px-4 py-3 text-ink-soft">{r.pan ?? '—'}</td>
      <td className="px-4 py-3 text-ink-soft">{r.family ?? '—'}</td>
      <td className="tabular px-4 py-3 text-right text-ink">{formatCount(r.folios)}</td>
      <td className="tabular px-4 py-3 text-right text-ink">{formatInrString(r.aum)}</td>
      <td className="tabular px-4 py-3 text-right text-ink">{formatCount(r.activeSips)}</td>
      <td className="px-4 py-3"><Badge tone={k.tone}>{k.label}</Badge></td>
      <td className="px-4 py-3"><Badge tone={r.status === 'ACTIVE' ? 'success' : 'neutral'}>{r.status === 'ACTIVE' ? 'Active' : 'Inactive'}</Badge></td>
      <td className="px-4 py-3 whitespace-nowrap text-ink-soft">{r.onboardedAt ? formatDate(r.onboardedAt) : '—'}</td>
    </tr>
  );
}

export default async function InvestorsPage({ searchParams }: Props): Promise<React.JSX.Element> {
  const params = await searchParams;
  if (!(await hasPermission('investors.read'))) return <NoAccess what="investor records" />;
  if (LegacyKeys.some((k) => first(params[k])) || first(params['joined']) === '30d') return <LegacyInvestorsView params={params} />;

  const tab = Tabs.find((t) => t.key === first(params['tab'])) ?? Tabs[0]!;
  const page = Math.max(1, Number(first(params['page'])) || 1);
  const [book, canAdd] = await Promise.all([
    getInvestorBook({
      type: tab.types, kyc: first(params['kycState']) || undefined, activity: first(params['activity']) || undefined, aum: first(params['aum']) || undefined,
      sort: first(params['sort']) || undefined, search: first(params['search']) || undefined,
      active: first(params['active']) || undefined, joined: first(params['joined']) || undefined, elss: first(params['elss']) || undefined,
      limit: PageSize, cursor: (page - 1) * PageSize,
    }),
    hasPermission('hufs.manage'),
  ]);
  const createdId = first(params['created']);
  const created: IndividualDetail | null = createdId && canAdd ? await getIndividual(createdId).catch(() => null) : null;
  const s = book.summary;
  const from = book.total ? (page - 1) * PageSize + 1 : 0;
  const to = (page - 1) * PageSize + book.items.length;
  const view = first(params['active']) === 'true' ? 'Active investors' : first(params['active']) === 'false' ? 'Inactive investors'
    : first(params['joined']) === 'month' ? 'New this month' : first(params['elss']) === 'true' ? 'ELSS investors' : null;

  return (
    <>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.015em] text-ink">Investors</h1>
          <p className="mt-1 text-[13.5px] text-ink-muted">Investor records across individuals, HUFs and corporates</p>
        </div>
        <div className="flex gap-2">
          <a href="/investors/export" className="inline-flex h-9.5 items-center gap-2 rounded-lg border border-line-strong bg-surface px-4 text-[13.5px] font-medium text-ink hover:bg-surface-sunken">
            <Download className="size-4" /> Export
          </a>
          {canAdd ? (
            <Link href="/investors/new" className="inline-flex h-9.5 items-center gap-2 rounded-lg bg-brand px-4 text-[13.5px] font-medium text-white hover:bg-brand-strong">
              <Plus className="size-4" /> Add investor
            </Link>
          ) : null}
        </div>
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-2" role="tablist" aria-label="Investor type">
        {Tabs.map((t) => {
          const on = t.key === tab.key;
          return (
            <Link
              key={t.label}
              href={href(params, { tab: t.key || null, page: null, active: null, joined: null, elss: null })}
              role="tab"
              aria-selected={on}
              className={cn(
                'inline-flex h-8.5 items-center gap-1.5 rounded-full px-3.5 text-[13px] transition-colors',
                on ? 'bg-navy text-white' : t.group ? 'text-ink-soft hover:text-ink' : 'border border-line-strong bg-surface text-ink hover:bg-surface-sunken',
                t.group && !on && 'px-1.5',
              )}
            >
              {t.label}
              {t.group ? null : <span className={cn('tabular', on ? 'text-white/80' : 'text-ink-muted')}>[{formatCount(book.counts[t.count])}]</span>}
            </Link>
          );
        })}
      </div>

      <section className="mb-5 rounded-xl border border-line bg-surface p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-semibold text-ink">Investor Summary</h2>
          <p className="flex items-center gap-2 text-[12.5px] text-ink-muted">
            All investor types · As on {formatDateTime(s.asOf)}
            <Link href={href(params, {})} prefetch={false} aria-label="Refresh" className="rounded p-1 hover:bg-surface-sunken hover:text-ink"><RefreshCw className="size-3.5" /></Link>
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Tile label="Total Investors" value={formatCount(s.total)} />
          <Tile label="Number of Families" value={formatCount(s.families)} />
          <Tile label="ELSS Investors" value={formatCount(s.elssInvestors)} />
          <Tile label="Active / Inactive" value={`${formatCount(s.active)} / ${formatCount(s.inactive)}`}>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Link href={href(params, { activity: 'active', page: null })} className="rounded-md border border-line px-2 py-1.5 hover:bg-surface-sunken">
                <span className="block text-[11.5px] text-ink-muted">Active</span><span className="tabular text-[13px] font-semibold text-ink">{formatCount(s.active)}</span>
              </Link>
              <Link href={href(params, { activity: 'inactive', page: null })} className="rounded-md border border-line px-2 py-1.5 hover:bg-surface-sunken">
                <span className="block text-[11.5px] text-ink-muted">Inactive</span><span className="tabular text-[13px] font-semibold text-ink">{formatCount(s.inactive)}</span>
              </Link>
            </div>
          </Tile>
          <Tile label="New Investors" value={formatCount(s.newThisMonth)} caption="This month" />
        </div>
      </section>

      <section className="rounded-xl border border-line bg-surface">
        <BookFilters />
        {view ? (
          <p className="px-5 pb-3 text-[13px] text-ink-muted">
            Showing: <b className="text-ink">{view}</b> · <Link href={href(params, { active: null, joined: null, elss: null, page: null })} className="text-brand hover:underline">Show everyone</Link>
          </p>
        ) : null}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-[13px]">
            <thead>
              <tr className="border-y border-line bg-surface-sunken text-left text-[12px] text-ink-muted">
                <th className="px-4 py-2.5 font-medium">Investor</th>
                <th className="px-4 py-2.5 font-medium">Type</th>
                <th className="px-4 py-2.5 font-medium">PAN</th>
                <th className="px-4 py-2.5 font-medium">Family</th>
                <th className="px-4 py-2.5 text-right font-medium">Folios</th>
                <th className="px-4 py-2.5 text-right font-medium">AUM</th>
                <th className="px-4 py-2.5 text-right font-medium">Active SIPs</th>
                <th className="px-4 py-2.5 font-medium">KYC</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Onboarded</th>
              </tr>
            </thead>
            <tbody>
              {book.items.length ? book.items.map((r) => <Row key={`${r.source}-${r.id}`} r={r} />) : (
                <tr><td colSpan={10} className="px-4 py-10 text-center text-ink-muted">No investors match.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3.5 text-[13px]">
          <p className="text-ink-muted">Showing {formatCount(from)}–{formatCount(to)} of {formatCount(book.total)}</p>
          <div className="flex gap-2">
            {page > 1 ? <Link href={href(params, { page: page > 2 ? String(page - 1) : null })} className="inline-flex h-8.5 items-center rounded-lg border border-line-strong px-3.5 font-medium text-ink hover:bg-surface-sunken">Previous</Link>
              : <span className="inline-flex h-8.5 items-center rounded-lg border border-line px-3.5 text-ink-muted">Previous</span>}
            {book.nextCursor ? <Link href={href(params, { page: String(page + 1) })} className="inline-flex h-8.5 items-center rounded-lg border border-line-strong px-3.5 font-medium text-ink hover:bg-surface-sunken">Next</Link>
              : <span className="inline-flex h-8.5 items-center rounded-lg border border-line px-3.5 text-ink-muted">Next</span>}
          </div>
        </div>
      </section>
      {created ? <CreatedModal investor={created} /> : null}
    </>
  );
}
