import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { Badge } from '@/components/ui/badge';
import { NoAccess } from '@/components/ui/no-access';
import { FixKycForm } from '@/features/individuals/components/fix-kyc';
import { ApiError } from '@/lib/api/errors';
import { getIndividual } from '@/lib/api/individuals';
import { hasPermission } from '@/lib/auth/session';
import type { IndividualDetail } from '@/types/admin-api.types';
import { cn } from '@/utils/cn';
import { formatDate, formatDateTime } from '@/utils/format';

export const metadata: Metadata = { title: 'Fix KYC · RiSips Admin' };

const Uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Props = { params: Promise<{ id: string }> };
type Result = 'Match' | 'Mismatch' | 'Not checked';
type Line = { field: string; submitted: string; record: string; result: Result };

const dmy = (iso: string) => (iso && iso.length === 10 ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : iso || '—');
const verdict = (ok: boolean | null | undefined): Result => (ok === true ? 'Match' : ok === false ? 'Mismatch' : 'Not checked');

/** Event types as a person would say them, for the history. */
const EventWords: Record<string, string> = {
  CREATED: 'Investor created by admin', DIGIO_SENT: 'Digio check sent', DIGIO_PASSED: 'Digio check passed', DIGIO_FAILED: 'KYC rejected (Digio check)',
  DIGIO_EXPIRED: 'Digio check expired', PAN_RECHECKED: 'PAN checked again', EDITED: 'Details edited', NSE_FAILED: 'NSE refused it', ACTIVE: 'Active on NSE',
  CANCELLED: 'Cancelled', TAKEN_OVER: 'Taken over by staff', HANDED_BACK: 'Handed back to the investor',
};

/** What was entered, beside what NSDL, DigiLocker, the bank or the KRA hold, from the last check. */
function comparison(inv: IndividualDetail, source: 'DIGIO' | 'KRA'): Line[] {
  const p = inv.person;
  const d = inv.details;
  if (source === 'KRA') {
    const k = p.kra!;
    return [
      { field: 'Name', submitted: p.fullName, record: k.name ?? '—', result: verdict(k.nameMatches) },
      { field: 'PAN', submitted: d.pan, record: `${k.remark}${k.kra ? ` (${k.kra})` : ''}`, result: k.ok ? 'Match' : 'Mismatch' },
    ];
  }
  const c = inv.digio!.check!;
  const r = c.result;
  return [
    { field: 'Name', submitted: p.fullName, record: c.nsdl.name ?? (c.nsdl.nameMatches ? 'Same as entered' : 'Different (see the reason)'), result: verdict(c.nsdl.nameMatches) },
    { field: 'Date of birth', submitted: dmy(p.dateOfBirth), record: r?.aadhaar ? 'From Aadhaar' : '—', result: verdict(r?.aadhaar?.dobMatches ?? r?.pan?.dobValid ?? null) },
    { field: 'PAN', submitted: d.pan, record: `NSDL: ${c.nsdl.status || '—'}`, result: c.nsdl.status === 'VALID' && (r?.pan ? r.pan.samePan && r.pan.photoMatchesNsdl : true) ? 'Match' : 'Mismatch' },
    { field: 'Aadhaar (last 4)', submitted: p.aadhaarLast4 || '—', record: r?.aadhaar?.last4 || '—', result: verdict(r?.aadhaar ? r.aadhaar.nameMatches && r.aadhaar.dobMatches !== false : null) },
    { field: 'Bank account', submitted: d.accountNo ? `··${d.accountNo.slice(-4)} · ${d.ifsc}` : '—', record: r?.bank ? `··${r.bank.accountLast4} · ${r.bank.ifsc}` : '—', result: verdict(r?.bank ? r.bank.status === 'COMPLETED' && r.bank.sameAccount && r.bank.nameMatches : null) },
  ];
}

/** KYC Rejections → one investor: why the check refused them, what to correct, and a new check. NSE individuals not yet registered only. */
export default async function FixKycPage({ params }: Props): Promise<React.JSX.Element> {
  if (!(await hasPermission('hufs.manage'))) return <NoAccess what="fixing KYC" />;
  const { id } = await params;
  if (!Uuid.test(id)) notFound();
  let investor: IndividualDetail;
  try {
    investor = await getIndividual(id);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
  // Fixable here only before NSE has them; after that the onboarding page says what to do.
  if (investor.steps.ucc?.ok || investor.status === 'CANCELLED') redirect(`/investors/onboarding/${id}`);
  const check = investor.digio?.check ?? null;
  const kra = investor.person.kra ?? null;
  const source: 'DIGIO' | 'KRA' | null = check?.state === 'FAILED' ? 'DIGIO' : kra && !kra.ok ? 'KRA' : null;
  // Not (or no longer) rejected: the form's last step shows where it stands.
  if (!source) redirect(`/investors/new/${id}/review`);

  const name = investor.person.fullName || investor.details.email;
  const attempts = check?.attempt ?? (check ? 1 : 0);
  const at = source === 'DIGIO' ? check!.finishedAt : kra!.checkedAt;
  const reasons = source === 'DIGIO' ? check!.problems : [investor.kyc?.problem ?? `KYC at the KRA: ${kra!.remark}`];
  const lines = comparison(investor, source);
  const history = [...investor.events].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));

  return (
    <div className="mx-auto max-w-[1180px]">
      <nav aria-label="Breadcrumb" className="mb-3 text-[13px] text-ink-muted">
        <Link href="/investors" className="text-brand hover:underline">Investors</Link> / <Link href="/investors/kyc-rejections" className="text-brand hover:underline">KYC Rejections</Link> / <span className="text-ink-soft">{name}</span>
      </nav>
      <h1 className="flex flex-wrap items-center gap-2 text-[22px] font-semibold tracking-[-0.015em] text-ink">{name} <Badge tone="danger">KYC rejected</Badge></h1>
      <p className="mt-1 mb-5 text-[13.5px] text-ink-muted">Individual (adult) · {investor.clientCode} · Fix the details and resubmit</p>

      <div className="mb-5 rounded-xl border border-danger/25 bg-danger-soft px-5 py-4">
        <p className="text-[14px] font-semibold text-danger">
          KYC rejected{at ? ` on ${formatDate(at)}` : ''}{attempts ? ` · Attempt ${attempts}` : ''}
          <span className="font-normal"> · {source === 'DIGIO' ? 'Digio check' : 'KRA check at NSE'}</span>
        </p>
        <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-[13px] text-danger">{reasons.map((r) => <li key={r}>{r}</li>)}</ul>
        {source === 'KRA' ? <p className="mt-2 text-[12.5px] text-danger">A KRA rejection is usually fixed by the investor with the KRA. Correct a wrong PAN or name here; otherwise check again once the KRA shows KYC Registered.</p> : null}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-5">
          <div className="rounded-xl border border-line bg-surface">
            <h2 className="px-5 pt-4 pb-3 text-[15px] font-semibold text-ink">What was submitted</h2>
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-y border-line bg-surface-sunken text-left text-[12px] text-ink-muted">
                  <th className="px-5 py-2.5 font-medium">Field</th><th className="px-3 py-2.5 font-medium">Submitted</th>
                  <th className="px-3 py-2.5 font-medium">Record</th><th className="px-5 py-2.5 font-medium">Result</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l) => (
                  <tr key={l.field} className="border-b border-line last:border-b-0">
                    <td className="px-5 py-3 text-ink-soft">{l.field}</td>
                    <td className="tabular px-3 py-3 text-ink">{l.submitted || '—'}</td>
                    <td className="tabular px-3 py-3 text-ink">{l.record}</td>
                    <td className="px-5 py-3"><Badge tone={l.result === 'Match' ? 'success' : l.result === 'Mismatch' ? 'danger' : 'neutral'}>{l.result}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-xl border border-line bg-surface p-5">
            <h2 className="mb-3 text-[15px] font-semibold text-ink">History</h2>
            {history.length ? (
              <ol className="space-y-3">
                {history.map((e) => (
                  <li key={e.id} className="flex gap-3">
                    <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', /FAILED|REFUSED/.test(e.type) ? 'bg-danger' : /PASSED|ACTIVE/.test(e.type) ? 'bg-success' : 'bg-line-strong')} />
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-medium text-ink">{EventWords[e.type] ?? e.type.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase())}</p>
                      <p className="text-[12px] text-ink-muted">{formatDateTime(e.createdAt)} · {e.staffName ?? 'System'}</p>
                      {e.note ? <p className="mt-0.5 text-[12.5px] break-words text-ink-soft">{e.note}</p> : null}
                    </div>
                  </li>
                ))}
              </ol>
            ) : <p className="text-[13px] text-ink-muted">Nothing recorded yet.</p>}
          </div>
        </div>
        <FixKycForm investor={investor} recheck={source} />
      </div>
    </div>
  );
}
