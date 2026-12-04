import { Download } from 'lucide-react';
import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { KycFilters, type FilterSelect } from '@/features/investors/components/kyc-filters';
import { first, queueQuery, type Params, type QueueKind } from '@/features/investors/kyc-query';
import { ReasonLabel, StageLabel, TypeChoices, TypeLabel, waitedSince } from '@/features/investors/kyc-labels';
import { getInvestorBook } from '@/lib/api/individuals';
import type { BookType, InvestorBookRow, KycStage, RejectionCategory } from '@/types/admin-api.types';
import { KycStages, RejectionCategories } from '@/types/admin-api.types';
import { formatCount, formatDate } from '@/utils/format';

// The two KYC queues under Investors: Pending KYC (still being checked) and KYC Rejections (refused, to fix and send
// again). Both read the Investors book (app investors and NSE clients), filtered on its KYC state.

const PageSize = 10;

const Views = {
  pending: {
    path: '/investors/pending-kyc', title: 'Pending KYC', subtitle: 'Investors whose KYC is still in progress',
    sorts: [['', 'Oldest first'], ['latest', 'Newest first'], ['name', 'Name']] as [string, string][],
  },
  rejected: {
    path: '/investors/kyc-rejections', title: 'KYC Rejections', subtitle: 'Investors whose KYC was rejected and need a fix',
    sorts: [['', 'Oldest first'], ['rejected', 'Latest rejection'], ['name', 'Name']] as [string, string][],
  },
} as const;

function pageHref(path: string, params: Params, page: number | null): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (typeof v === 'string' && v && k !== 'page') q.set(k, v);
  if (page && page > 1) q.set('page', String(page));
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}

function Tile({ label, value }: { label: string; value: string }): React.JSX.Element {
  return (
    <div className="rounded-xl border border-line bg-surface p-5">
      <p className="text-[13px] text-ink-muted">{label}</p>
      <p className="tabular mt-2 text-[24px] font-semibold text-ink">{value}</p>
    </div>
  );
}

const Th = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
  <th className={`px-4 py-2.5 font-medium ${className}`}>{children}</th>
);

function TypeCell({ type }: { type: BookType }): React.JSX.Element {
  const t = TypeLabel[type];
  return <Badge tone={t.tone}>{t.label}</Badge>;
}

function PendingRow({ r }: { r: InvestorBookRow }): React.JSX.Element {
  const stage: KycStage | null = r.kycStage ?? null;
  return (
    <tr className="border-b border-line last:border-b-0 hover:bg-surface-sunken/60">
      <td className="px-4 py-3"><Link href={r.href} className="font-medium text-brand hover:underline">{r.name}</Link></td>
      <td className="px-4 py-3"><TypeCell type={r.type} /></td>
      <td className="tabular px-4 py-3 text-ink-soft">{r.pan || '—'}</td>
      <td className="px-4 py-3 text-ink-soft">{r.addedBy ?? '—'}</td>
      <td className="px-4 py-3">{stage ? <Badge tone="warn">{StageLabel[stage]}</Badge> : '—'}</td>
      <td className="px-4 py-3 whitespace-nowrap text-ink-soft">
        {r.onboardedAt ? formatDate(r.onboardedAt) : '—'}
        {r.onboardedAt ? <span className="block text-[12px] text-ink-muted">{waitedSince(r.onboardedAt)}</span> : null}
      </td>
      <td className="px-4 py-3"><Link href={r.href} className="font-medium text-brand hover:underline">View status</Link></td>
    </tr>
  );
}

function RejectedRow({ r }: { r: InvestorBookRow }): React.JSX.Element {
  const x = r.kycRejection ?? null;
  const category: RejectionCategory = x?.category ?? 'OTHER';
  return (
    <tr className="border-b border-line align-top last:border-b-0 hover:bg-surface-sunken/60">
      <td className="px-4 py-3"><Link href={r.href} className="font-medium text-brand hover:underline">{r.name}</Link></td>
      <td className="px-4 py-3"><TypeCell type={r.type} /></td>
      <td className="tabular px-4 py-3 text-ink-soft">{r.pan || '—'}</td>
      <td className="max-w-[320px] px-4 py-3">
        <Badge tone="danger">{ReasonLabel[category]}</Badge>
        {x?.reason ? <p className="mt-1 line-clamp-2 text-[12px] text-ink-muted" title={x.reason}>{x.reason}</p> : null}
      </td>
      <td className="px-4 py-3 whitespace-nowrap text-ink-soft">{x?.at ? formatDate(x.at) : '—'}</td>
      <td className="tabular px-4 py-3 text-ink-soft">{x?.attempts ? formatCount(x.attempts) : '—'}</td>
      <td className="px-4 py-3 whitespace-nowrap">
        {x?.fixable
          ? <Link href={`/investors/kyc-rejections/${r.id}`} className="font-medium text-brand hover:underline">Fix &amp; resubmit</Link>
          : <Link href={r.href} className="font-medium text-brand hover:underline" title={x?.source === 'APP' ? 'The investor fixes it in the app' : 'Fixed with the KRA or NSE, not here'}>View</Link>}
      </td>
    </tr>
  );
}

export async function KycQueue({ kind, params }: { kind: QueueKind; params: Params }): Promise<React.JSX.Element> {
  const v = Views[kind];
  const page = Math.max(1, Number(first(params['page'])) || 1);
  const book = await getInvestorBook({ ...queueQuery(kind, params), limit: PageSize, cursor: (page - 1) * PageSize });
  const k = book.kycSummary;
  const from = book.total ? (page - 1) * PageSize + 1 : 0;
  const to = (page - 1) * PageSize + book.items.length;
  const exportQuery = new URLSearchParams(Object.entries(params).filter(([key, val]) => typeof val === 'string' && val && key !== 'page') as [string, string][]).toString();
  const selects: FilterSelect[] = [
    { key: 'type', label: 'Investor type', choices: TypeChoices },
    kind === 'pending'
      ? { key: 'stage', label: 'Stage', choices: [['', 'All'], ...KycStages.map((s): [string, string] => [s, StageLabel[s]])] }
      : { key: 'reason', label: 'Reason', choices: [['', 'All'], ...RejectionCategories.map((c): [string, string] => [c, ReasonLabel[c]])] },
    { key: 'sort', label: 'Sort by', choices: v.sorts },
  ];
  const tiles: [string, string][] = !k ? []
    : kind === 'pending'
      ? [['Pending KYC', formatCount(k.pending)], ['Added today', formatCount(k.pendingAddedToday)], ['Waiting longest', k.oldestPendingSince ? waitedSince(k.oldestPendingSince) : '—']]
      : [['KYC rejections', formatCount(k.rejected)], ['Rejected this week', formatCount(k.rejectedThisWeek)], ['Resubmitted', formatCount(k.resubmitted)]];

  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-3 text-[13px] text-ink-muted">
        <Link href="/investors" className="text-brand hover:underline">Investors</Link> / <span className="text-ink-soft">{v.title}</span>
      </nav>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.015em] text-ink">{v.title}</h1>
          <p className="mt-1 text-[13.5px] text-ink-muted">{v.subtitle}</p>
        </div>
        <a href={`${v.path}/export${exportQuery ? `?${exportQuery}` : ''}`} className="inline-flex h-9.5 items-center gap-2 rounded-lg border border-line-strong bg-surface px-4 text-[13.5px] font-medium text-ink hover:bg-surface-sunken">
          <Download className="size-4" /> Export
        </a>
      </div>

      {book.nseUnavailable ? (
        <p className="mb-4 rounded-md border border-warn/30 bg-warn-soft px-3 py-2 text-[13px] text-warn" role="status">
          The NSE backend isn’t answering, so investors onboarded on NSE are missing from this list. Try again in a few minutes.
        </p>
      ) : null}

      {tiles.length ? <div className="mb-5 grid gap-3 sm:grid-cols-3">{tiles.map(([label, value]) => <Tile key={label} label={label} value={value} />)}</div> : null}

      <section className="rounded-xl border border-line bg-surface">
        <KycFilters selects={selects} placeholder="Name or PAN" />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-[13px]">
            <thead>
              <tr className="border-y border-line bg-surface-sunken text-left text-[12px] text-ink-muted">
                <Th>Investor</Th><Th>Type</Th><Th>PAN</Th>
                {kind === 'pending'
                  ? <><Th>Added by</Th><Th>Stage</Th><Th>Pending since</Th></>
                  : <><Th>Rejection reason</Th><Th>Rejected on</Th><Th>Attempts</Th></>}
                <Th>Action</Th>
              </tr>
            </thead>
            <tbody>
              {book.items.length ? book.items.map((r) => (kind === 'pending' ? <PendingRow key={`${r.source}-${r.id}`} r={r} /> : <RejectedRow key={`${r.source}-${r.id}`} r={r} />)) : (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-ink-muted">{kind === 'pending' ? 'No investor is waiting on KYC.' : 'No KYC rejections.'}</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3.5 text-[13px]">
          <p className="text-ink-muted">Showing {formatCount(from)}–{formatCount(to)} of {formatCount(book.total)}</p>
          <div className="flex gap-2">
            {page > 1 ? <Link href={pageHref(v.path, params, page - 1)} className="inline-flex h-8.5 items-center rounded-lg border border-line-strong px-3.5 font-medium text-ink hover:bg-surface-sunken">Previous</Link>
              : <span className="inline-flex h-8.5 items-center rounded-lg border border-line px-3.5 text-ink-muted">Previous</span>}
            {book.nextCursor ? <Link href={pageHref(v.path, params, page + 1)} className="inline-flex h-8.5 items-center rounded-lg border border-line-strong px-3.5 font-medium text-ink hover:bg-surface-sunken">Next</Link>
              : <span className="inline-flex h-8.5 items-center rounded-lg border border-line px-3.5 text-ink-muted">Next</span>}
          </div>
        </div>
      </section>
    </>
  );
}
