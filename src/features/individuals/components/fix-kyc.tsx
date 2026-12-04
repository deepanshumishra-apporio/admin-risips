'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { Field, TextArea, TextInput } from '@/components/ui/field';
import { resubmitKyc, type StepState } from '@/features/individuals/actions';
import { FieldError } from '@/features/individuals/components/wizard-shell';
import type { IndividualDetail } from '@/types/admin-api.types';

/** KYC Rejections → the right-hand form: the identity details to correct, a remark for the audit log, and Resubmit. */
export function FixKycForm({ investor, recheck }: { investor: IndividualDetail; recheck: 'DIGIO' | 'KRA' }): React.JSX.Element {
  const p = investor.person;
  const d = investor.details;
  const [form, setForm] = useState({ fullName: p.fullName, dateOfBirth: p.dateOfBirth, pan: d.pan, aadhaar: '', aadhaarConsent: Boolean(p.aadhaarConsentAt) });
  const [remark, setRemark] = useState('');
  const [state, setState] = useState<StepState>({ error: null });
  const [pending, start] = useTransition();
  const set = (k: keyof typeof form, v: string | boolean) => setForm((f) => ({ ...f, [k]: v }));
  // the rest of the details step goes back as it was, so only these fields change
  const body = () => ({ mobile: d.mobile, mobileBelongsTo: p.mobileBelongsTo || 'SE', gender: p.gender || 'M', ...form });
  const run = (draft: boolean) => start(async () => setState(await resubmitKyc(investor.id, body(), remark, { draft, recheck })));
  const f = state.fields ?? {};
  return (
    <div className="rounded-xl border border-line bg-surface p-5">
      <h2 className="text-[15px] font-semibold text-ink">Correct the details</h2>
      <p className="mt-1 mb-4 text-[12.5px] text-ink-muted">
        {recheck === 'DIGIO'
          ? 'Resubmit saves these and starts a new Digio check: Digio texts the investor a fresh link to verify PAN, Aadhaar and bank.'
          : 'Resubmit saves these and asks NSE again whether the PAN’s KYC is registered at a KRA.'}
      </p>
      {state.error ? <p className="mb-4 rounded-md border border-danger/25 bg-danger-soft px-3 py-2 text-[13px] text-danger" role="alert">{state.error}</p> : null}
      {state.done ? <p className="mb-4 rounded-md border border-success/25 bg-success-soft px-3 py-2 text-[13px] text-success" role="status">{state.done}</p> : null}
      <div className="space-y-4">
        <Field label="Name as per PAN" required>
          <TextInput value={form.fullName} onChange={(e) => set('fullName', e.target.value)} aria-invalid={Boolean(f['fullName'])} className={f['fullName'] ? 'border-danger' : ''} />
          <FieldError message={f['fullName']} />
        </Field>
        <Field label="Date of birth" required>
          <TextInput type="date" value={form.dateOfBirth} onChange={(e) => set('dateOfBirth', e.target.value)} />
          <FieldError message={f['dateOfBirth']} />
        </Field>
        <Field label="PAN" required>
          <TextInput value={form.pan} onChange={(e) => set('pan', e.target.value.toUpperCase())} maxLength={10} className="uppercase tabular" />
          <FieldError message={f['pan']} />
        </Field>
        <Field label="Aadhaar number" hint={p.aadhaarLast4 ? `Saved: XXXX XXXX ${p.aadhaarLast4}. Leave blank to keep it.` : undefined}>
          <TextInput inputMode="numeric" value={form.aadhaar} onChange={(e) => set('aadhaar', e.target.value)} placeholder="12-digit Aadhaar" maxLength={14} className="tabular" />
          <FieldError message={f['aadhaar']} />
        </Field>
        <label className="flex items-start gap-2.5 text-[13.5px] text-ink">
          <input type="checkbox" className="mt-0.5 size-4 accent-brand" checked={form.aadhaarConsent} onChange={(e) => set('aadhaarConsent', e.target.checked)} />
          The investor has consented to use Aadhaar again for KYC.
        </label>
        <FieldError message={f['aadhaarConsent']} />
        <Field label="Remarks for the audit log" required>
          <TextArea rows={3} value={remark} onChange={(e) => setRemark(e.target.value)} maxLength={500} placeholder="What was wrong and what you corrected" />
          <FieldError message={f['remark']} />
        </Field>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
        <Link href="/investors/kyc-rejections" className="inline-flex h-9.5 items-center rounded-lg border border-line-strong bg-surface px-4 text-[13.5px] font-medium text-ink hover:bg-surface-sunken">Cancel</Link>
        <Button type="button" onClick={() => run(true)} disabled={pending}>Save draft</Button>
        <Button type="button" variant="primary" onClick={() => run(false)} disabled={pending}>{pending ? 'Sending…' : 'Resubmit for KYC'}</Button>
      </div>
    </div>
  );
}
