'use client';

import { CheckCircle2, Download, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useTransition, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { createIndividual, refreshDigio, startDigio, type StepState } from '@/features/individuals/actions';
import { Note, Pill } from '@/features/individuals/components/wizard-shell';
import type { DigioState, IndividualDetail, IndividualOptions } from '@/types/admin-api.types';
import { formatDateTime } from '@/utils/format';

const label = (list: { value: string; label: string }[], value: string) => list.find((o) => o.value === value)?.label ?? value ?? '—';
const dmy = (iso: string) => (iso && iso.length === 10 ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : iso || '—');

function Block({ title, edit, rows }: { title: string; edit: string; rows: [string, ReactNode][] }): React.JSX.Element {
  return (
    <div className="rounded-lg border border-line p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-[14px] font-semibold text-ink">{title}</h3>
        <Link href={edit} className="text-[13px] font-medium text-brand hover:underline">Edit</Link>
      </div>
      <dl className="grid grid-cols-[minmax(110px,40%)_1fr] gap-x-3 gap-y-2 text-[13px]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-ink-muted">{k}</dt>
            <dd className="min-w-0 break-words text-ink">{v || '—'}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const DigioWords: Record<DigioState, { label: string; tone: 'success' | 'warn' | 'danger' | 'neutral' }> = {
  NOT_STARTED: { label: 'Not started', tone: 'neutral' },
  STALE: { label: 'Out of date', tone: 'warn' },
  SENT: { label: 'Link sent to the investor', tone: 'warn' },
  IN_PROGRESS: { label: 'Investor is verifying', tone: 'warn' },
  PASSED: { label: 'Passed', tone: 'success' },
  FAILED: { label: 'Failed', tone: 'danger' },
  EXPIRED: { label: 'Expired', tone: 'danger' },
};

/**
 * The Digio check: Digio texts the investor a link to verify their PAN card, Aadhaar (DigiLocker) and bank account (₹1),
 * and the NSE backend compares the result with what was entered. "Create investor" waits for a pass when it is required.
 */
function DigioPanel({ investor }: { investor: IndividualDetail }): React.JSX.Element | null {
  const digio = investor.digio;
  const router = useRouter();
  const [state, setState] = useState<StepState>({ error: null });
  const [pending, start] = useTransition();
  if (!digio || !digio.configured) return null;
  const c = digio.check;
  const words = DigioWords[digio.state];
  const run = (action: () => Promise<StepState>) => start(async () => {
    const r = await action();
    setState(r);
    router.refresh();
  });
  // Starting one again can bill another penny drop, so only when it can't go on as it is.
  const canStart = digio.state === 'NOT_STARTED' || digio.state === 'STALE' || digio.state === 'EXPIRED';
  const running = digio.state === 'SENT' || digio.state === 'IN_PROGRESS';
  const missingBeforeDigio = Object.entries(investor.missing).filter(([k]) => k !== 'digio');
  return (
    <div className="mt-5 rounded-lg border border-line p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex flex-wrap items-center gap-2 text-[14px] font-semibold text-ink">
            Digio check <Pill tone={words.tone}>{words.label}</Pill>
            {c?.attempt && c.attempt > 1 ? <span className="text-[12px] font-normal text-ink-muted">Attempt {c.attempt}</span> : null}
          </h3>
          <p className="mt-1 max-w-[720px] text-[13px] text-ink-soft">
            Digio texts the investor ({investor.details.mobile ? `+91 ${investor.details.mobile}` : 'their mobile'}) a link to verify their PAN card, Aadhaar through
            DigiLocker and bank account (₹1). {digio.required ? 'NSE gets the investor only after it passes.' : 'Not required on this server.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canStart ? (
            <Button variant="primary" onClick={() => run(() => startDigio(investor.id, digio.state !== 'NOT_STARTED'))} disabled={pending || missingBeforeDigio.length > 0}>
              {pending ? 'Sending…' : digio.state === 'NOT_STARTED' ? 'Send Digio link' : 'Send a new link'}
            </Button>
          ) : null}
          {running ? (
            <>
              <Button onClick={() => run(() => refreshDigio(investor.id))} disabled={pending} icon={<RefreshCw className="size-3.5" />}>{pending ? 'Reading…' : 'Refresh'}</Button>
              <Button variant="ghost" onClick={() => run(() => startDigio(investor.id, true))} disabled={pending}>Send a new link</Button>
            </>
          ) : null}
          {digio.state === 'FAILED' ? (
            <Link href={`/investors/kyc-rejections/${investor.id}`} className="inline-flex h-9.5 items-center rounded-lg bg-brand px-4 text-[13.5px] font-medium text-white hover:bg-brand-strong">Fix &amp; resubmit</Link>
          ) : null}
        </div>
      </div>
      {canStart && missingBeforeDigio.length ? <p className="mt-2 text-[12.5px] text-ink-muted">Fill in the steps above first: the check runs on the details as entered.</p> : null}
      {c && c.problems.length && (digio.state === 'FAILED' || digio.state === 'EXPIRED') ? (
        <ul className="mt-3 list-disc space-y-1 rounded-md border border-danger/25 bg-danger-soft py-2 pr-3 pl-7 text-[13px] text-danger">{c.problems.map((p) => <li key={p}>{p}</li>)}</ul>
      ) : null}
      {digio.state === 'STALE' ? <p className="mt-2 text-[12.5px] text-warn">{digio.blocker}</p> : null}
      {c && running ? <p className="mt-2 text-[12.5px] text-ink-muted">Sent {formatDateTime(c.startedAt)}{c.checkedAt ? ` · last read ${formatDateTime(c.checkedAt)}` : ''}. The backend also reads it every 10 minutes.</p> : null}
      {state.error ? <p className="mt-2 text-[12.5px] text-danger" role="alert">{state.error}</p> : state.done ? <p className="mt-2 text-[12.5px] text-success">{state.done}</p> : null}
    </div>
  );
}

/** Step 6: everything entered, the Digio check, and "Create investor" (sends it to NSE). */
export function ReviewStep({ investor, options }: { investor: IndividualDetail; options: IndividualOptions }): React.JSX.Element {
  const p = investor.person;
  const d = investor.details;
  const base = `/investors/new/${investor.id}`;
  const [confirming, setConfirming] = useState(false);
  const [state, setState] = useState<StepState>({ error: null });
  const [allowNew, setAllowNew] = useState(false);
  const [pending, start] = useTransition();
  const missing = Object.values(investor.missing);
  const resubmitted = useSearchParams().get('resubmitted') === '1';
  const digio = investor.digio;
  const bankCheck = digio?.check?.result?.bank ?? null;
  const duplicate = investor.lastError && /already has this investor PAN/.test(investor.lastError);
  const create = () => start(async () => setState(await createIndividual(investor.id, allowNew)));

  return (
    <div>
      {resubmitted ? <p className="mb-4 rounded-md border border-success/25 bg-success-soft px-3 py-2 text-[13px] text-success" role="status">Resubmitted. The new check is below; the KYC Rejections list shows the investor as pending again.</p> : null}
      {investor.lastError ? <p className="mb-4 rounded-md border border-danger/25 bg-danger-soft px-3 py-2 text-[13px] text-danger">{investor.lastError}</p> : null}
      {missing.length ? (
        <Note tone="danger">Before creating the investor: {missing.slice(0, 3).join(' ')}{missing.length > 3 ? ` (and ${missing.length - 3} more)` : ''}</Note>
      ) : null}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Block title="Investor" edit={`${base}/details`} rows={[
          ['Name', p.fullName], ['Date of birth', dmy(p.dateOfBirth)], ['Email', d.email], ['Mobile', d.mobile ? `+91 ${d.mobile}` : ''],
        ]} />
        <Block title="Identity" edit={`${base}/details`} rows={[
          ['PAN', d.pan], ['Aadhaar (last 4)', p.aadhaarLast4 ? `XXXX XXXX ${p.aadhaarLast4}` : ''], ['KYC consent', p.aadhaarConsentAt ? 'Recorded' : 'Not recorded'],
          ['PAN on NSE', p.panCheckedAt ? 'No client yet (checked)' : 'Not checked'],
          ['KYC at the KRA', p.kra ? (p.kra.ok ? `Registered${p.kra.kra ? ` (${p.kra.kra})` : ''}` : `${p.kra.remark}: not usable`) : 'Not checked (press Verify PAN)'],
          ...(digio?.configured ? [['Digio check', DigioWords[digio.state].label] as [string, string]] : []),
        ]} />
        <Block title="Profile" edit={`${base}/profile`} rows={[
          ['Tax status', 'Resident individual'], ['Occupation', label(options.occupations, p.occupation)], ['Annual income', label(options.incomeSlabs, d.incomeSlab)],
          ['Address', [d.address1, d.address2, d.address3, d.city, label(options.states, d.state), d.pincode].filter(Boolean).join(', ')],
        ]} />
        <Block title="Bank & payment" edit={`${base}/bank`} rows={[
          ['Bank', [p.bankName, p.bankBranch].filter(Boolean).join(' · ')], ['Account (last 4)', d.accountNo ? `··${d.accountNo.slice(-4)} · ${d.ifsc}` : ''],
          ['Penny drop', bankCheck ? (bankCheck.status === 'COMPLETED' && bankCheck.sameAccount && bankCheck.nameMatches ? `Verified by Digio (₹1) · ${bankCheck.nameWithBank}` : `Not verified (${bankCheck.status || 'no status'})`) : digio?.configured ? 'With the Digio check' : 'By NSE, after the investor approves'],
          ['UPI ID', p.upiId], ['Mandate', p.mandate ? `₹${p.mandate.limit.toLocaleString('en-IN')} per debit, once active` : 'None'],
        ]} />
        <div className="lg:col-span-2">
          <Block title="Nominee" edit={`${base}/nominee`} rows={
            p.nomineeOptOut ? [['Nominee', 'Opted out']]
              : p.nominees.length ? p.nominees.map((n, i) => [`Nominee ${i + 1}`, `${n.name} · ${label(options.relationships, n.relationship)} · ${n.share}%`] as [string, string])
                : [['Nominee', 'Not answered yet']]
          } />
        </div>
      </div>

      <DigioPanel investor={investor} />

      <div className="mt-5">
        <Note>
          The account opening form (AOF) is generated automatically. No signature is needed for admin onboarding: NSE records the investor’s consent (eLog)
          when they approve on its OTP link. <a href={`${base}/aof`} className="inline-flex items-center gap-1 font-medium underline"><Download className="size-3.5" />Download AOF</a> for your records.
        </Note>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-line pt-5">
        <Link href={`${base}/nominee`} className="inline-flex h-9.5 items-center rounded-lg border border-line-strong bg-surface px-4 text-[13.5px] font-medium text-ink hover:bg-surface-sunken">Back</Link>
        <Button variant="primary" disabled={missing.length > 0} onClick={() => setConfirming(true)} title={missing[0]}>Create investor</Button>
      </div>

      <Modal
        open={confirming}
        eyebrow={options.nseLive ? 'NSE (live)' : 'NSE UAT'}
        title="Create this investor on NSE?"
        onClose={() => !pending && setConfirming(false)}
        footer={
          <div className="flex justify-end gap-2">
            <Button onClick={() => setConfirming(false)} disabled={pending}>Back</Button>
            <Button variant="primary" onClick={create} disabled={pending}>{pending ? 'Sending to NSE…' : 'Create investor'}</Button>
          </div>
        }
      >
        <div className="space-y-3 text-[13.5px] text-ink-soft">
          <p>
            <b className="text-ink">{p.fullName}</b> is registered on NSE as client <b className="tabular text-ink">{d.clientCode}</b>, with their FATCA declaration.
          </p>
          <p>NSE then sends a 6-digit OTP link to <b className="text-ink">{d.email}</b> and <b className="text-ink">+91 {d.mobile}</b>. The account is approved only after the investor verifies it.</p>
          <p>Details can’t be changed here once NSE has them.</p>
          {duplicate ? (
            <label className="flex items-start gap-2 rounded-md border border-warn/30 bg-warn-soft px-3 py-2 text-[13px] text-warn">
              <input type="checkbox" className="mt-0.5 accent-brand" checked={allowNew} onChange={(e) => setAllowNew(e.target.checked)} />
              NSE already has this PAN. Create a new client code anyway (only if the existing one can’t be used).
            </label>
          ) : null}
          {state.error ? <p className="rounded-md bg-danger-soft px-3 py-2 text-[13px] text-danger" role="alert">{state.error}</p> : null}
        </div>
      </Modal>
    </div>
  );
}

/** On the Investors page after "Create investor" (?created=id). */
export function CreatedModal({ investor }: { investor: IndividualDetail }): React.JSX.Element {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const close = () => {
    setOpen(false);
    router.replace('/investors');
  };
  return (
    <Modal open={open} title="Investor created" onClose={close} footer={
      <div className="flex justify-end gap-2">
        <Link href={`/investors/onboarding/${investor.id}`} className="inline-flex h-9.5 items-center rounded-lg bg-brand px-4 text-[13.5px] font-medium text-white hover:bg-brand-strong">View onboarding status</Link>
      </div>
    }>
      <div className="space-y-4">
        <span className="flex size-12 items-center justify-center rounded-full bg-success-soft"><CheckCircle2 className="size-6 text-success" /></span>
        <p className="text-[13.5px] text-ink-soft">
          NSE has sent {investor.details.email} its approval link with an OTP. The investor is invest-ready once they approve it (NSE then records
          their consent, so no signed AOF is needed) and NSE has checked the bank and KYC.
        </p>
        <dl className="space-y-1.5 rounded-md border border-line bg-surface-sunken px-3.5 py-3 text-[13px]">
          {[
            ['Investor ID', investor.clientCode],
            ['Type', 'Individual (adult)'],
            ['KYC status', 'In progress'],
            ['Consent', 'Waiting for the investor’s OTP approval'],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3"><dt className="text-ink-soft">{k}</dt><dd className="tabular text-right font-semibold text-ink">{v}</dd></div>
          ))}
        </dl>
      </div>
    </Modal>
  );
}
