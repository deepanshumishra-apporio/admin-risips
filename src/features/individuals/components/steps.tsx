'use client';

import { Building2, Globe, Plus, Trash2, User, UserRound, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Field, SelectInput, TextInput } from '@/components/ui/field';
import { checkPan, lookupIfsc, saveStep, startIndividual, type StepState } from '@/features/individuals/actions';
import { FieldError, Note, Pill, Section } from '@/features/individuals/components/wizard-shell';
import type { IndividualDetail, IndividualNominee, IndividualOptions, IndividualStep } from '@/types/admin-api.types';
import { cn } from '@/utils/cn';

const Initial: StepState = { error: null };

/** Back, Save draft and Continue, as at the foot of every step. */
function Footer({ back, onDraft, onContinue, pending, continueLabel = 'Continue', extra }: {
  back: string; onDraft?: () => void; onContinue: () => void; pending: boolean; continueLabel?: string; extra?: ReactNode;
}): React.JSX.Element {
  return (
    <div className="mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-line pt-5">
      {extra}
      <Link href={back} className="inline-flex h-9.5 items-center rounded-lg border border-line-strong bg-surface px-4 text-[13.5px] font-medium text-ink hover:bg-surface-sunken">
        Back
      </Link>
      {onDraft ? <Button type="button" onClick={onDraft} disabled={pending}>Save draft</Button> : null}
      <Button type="button" variant="primary" onClick={onContinue} disabled={pending}>{pending ? 'Saving…' : continueLabel}</Button>
    </div>
  );
}

function Status({ state }: { state: StepState }): React.JSX.Element | null {
  if (state.error) return <p className="mb-4 rounded-md border border-danger/25 bg-danger-soft px-3 py-2 text-[13px] text-danger" role="alert">{state.error}</p>;
  if (state.done) return <p className="mb-4 rounded-md border border-success/25 bg-success-soft px-3 py-2 text-[13px] text-success" role="status">{state.done}</p>;
  return null;
}

/** Runs a save and keeps its answer for the form. */
function useSave(id: string, step: IndividualStep) {
  const [state, setState] = useState<StepState>(Initial);
  const [pending, start] = useTransition();
  const run = (body: Record<string, unknown>, opts: { draft?: boolean; stay?: boolean } = {}, after?: () => void) =>
    start(async () => {
      const r = await saveStep(id, step, body, opts);
      setState(r);
      if (!r.error) after?.();
    });
  return { state, setState, pending, run, start };
}

// --- 1. Investor type ------------------------------------------------------------------------

/** `off`: shown, not selectable yet, with why. */
const Types = [
  { value: 'ADULT', group: 'Individual', title: 'Individual (adult)', text: 'Resident individual aged 18 or above.', needs: 'PAN, Aadhaar, bank account; the investor approves on NSE’s OTP link', icon: User, off: null },
  { value: 'MINOR', group: 'Individual', title: 'Individual (minor)', text: 'Account for a child, operated by a guardian.', needs: 'Birth proof, guardian PAN and KYC', icon: UserRound, off: 'Not available yet: NSE accounts for minors need guardian details this admin doesn’t collect.' },
  { value: 'NRI', group: 'Individual', title: 'Individual (NRI)', text: 'Non-resident Indian investing from abroad.', needs: 'PAN, overseas address, NRE or NRO account', icon: Globe, off: 'Not available yet.' },
  { value: 'HUF', group: 'Non-individual', title: 'HUF', text: 'Hindu Undivided Family, operated by the Karta.', needs: 'HUF form, HUF PAN, HUF declaration, Karta KYC', icon: Users, off: null },
  { value: 'CORPORATE', group: 'Non-individual', title: 'Corporate', text: 'Companies, LLPs, firms and trusts.', needs: 'Corporate form, PAN, incorporation proof, board resolution, signatory KYC', icon: Building2, off: null },
] as const;

export function TypeStep(): React.JSX.Element {
  const router = useRouter();
  const [type, setType] = useState<(typeof Types)[number]['value']>('ADULT');
  const go = () => router.push(type === 'HUF' ? '/onboarding/hufs/new' : type === 'CORPORATE' ? '/onboarding/companies/new' : '/investors/new/individual');
  return (
    <div>
      {(['Individual', 'Non-individual'] as const).map((group) => (
        <div key={group} className="mb-5">
          <p className="mb-2.5 text-[13px] font-medium text-ink-soft">{group}</p>
          <div className={cn('grid gap-3', group === 'Individual' ? 'sm:grid-cols-3' : 'sm:grid-cols-2')}>
            {Types.filter((t) => t.group === group).map((t) => {
              const off = t.off !== null;
              const on = type === t.value;
              return (
                <label
                  key={t.value}
                  className={cn(
                    'flex cursor-pointer gap-3 rounded-lg border p-4 transition-colors',
                    on ? 'border-brand bg-brand-soft ring-2 ring-brand/15' : 'border-line-strong hover:bg-surface-sunken',
                    off && 'cursor-not-allowed opacity-60 hover:bg-transparent',
                  )}
                >
                  <input type="radio" name="type" className="mt-1 accent-brand" checked={on} disabled={off} onChange={() => setType(t.value)} />
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 text-[14px] font-semibold text-ink"><t.icon className="size-4 text-ink-muted" />{t.title}</span>
                    <span className="mt-0.5 block text-[13px] text-ink-soft">{t.text}</span>
                    <span className="mt-1.5 block text-[12px] text-ink-muted">Needs: {t.needs}</span>
                    {t.off ? <span className="mt-1.5 block text-[12px] font-medium text-warn">{t.off}</span> : null}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      ))}
      <div className="flex justify-end gap-2 border-t border-line pt-5">
        <Link href="/investors" className="inline-flex h-9.5 items-center rounded-lg border border-line-strong bg-surface px-4 text-[13.5px] font-medium text-ink hover:bg-surface-sunken">Cancel</Link>
        <Button variant="primary" onClick={go}>Continue</Button>
      </div>
    </div>
  );
}

// --- 2. Investor details: contact, identity, PAN and Aadhaar ----------------------------------------------------------

export function DetailsStep({ options, investor }: { options: IndividualOptions; investor: IndividualDetail | null }): React.JSX.Element {
  const p = investor?.person ?? null;
  const d = investor?.details ?? null;
  // A new investor has no id until the first save creates the draft (and reserves the NSE client code).
  const [id, setId] = useState<string | null>(investor?.id ?? null);
  const [saved, setSaved] = useState({ email: d?.email ?? '', emailBelongsTo: p?.emailBelongsTo || 'SE' });
  const [contact, setContact] = useState(saved);
  const [form, setForm] = useState({
    mobile: d?.mobile ?? '', mobileBelongsTo: p?.mobileBelongsTo || 'SE', fullName: p?.fullName ?? '', dateOfBirth: p?.dateOfBirth ?? '', gender: p?.gender || 'M',
    pan: d?.pan ?? '', aadhaar: '', aadhaarConsent: Boolean(p?.aadhaarConsentAt),
  });
  const [aadhaarChecked, setAadhaarChecked] = useState<boolean | null>(p?.aadhaarLast4 ? true : null);
  const [panState, setPanState] = useState<StepState>({ error: null });
  const [state, setState] = useState<StepState>(Initial);
  const [pending, start] = useTransition();
  const set = (k: keyof typeof form, v: string | boolean) => setForm((f) => ({ ...f, [k]: v }));
  const f = state.fields ?? {};
  const panSaved = Boolean(d?.pan) && form.pan.toUpperCase() === d?.pan;
  // NSE's KYC answer: from this "Verify PAN", else as saved
  const kra = panState.kra !== undefined ? panState.kra : p?.kra ?? null;

  /** The investor's id, creating the draft from the email first; a changed email is saved on its own. Null after an error. */
  const ensure = async (): Promise<string | null> => {
    if (!id) {
      const r = await startIndividual(contact.email, contact.emailBelongsTo);
      if (!r.id) {
        setState(r);
        return null;
      }
      setId(r.id);
      setSaved(contact);
      // the address becomes the draft's own, so a reload (or Back from the next step) finds it
      window.history.replaceState(null, '', `/investors/new/${r.id}/details`);
      return r.id;
    }
    if (contact.email !== saved.email || contact.emailBelongsTo !== saved.emailBelongsTo) {
      const r = await saveStep(id, 'email', contact, { stay: true });
      if (r.error) {
        setState(r);
        return null;
      }
      setSaved(contact);
    }
    return id;
  };
  const save = (draft: boolean) =>
    start(async () => {
      const at = await ensure();
      if (!at) return;
      setState(await saveStep(at, 'details', form, { draft }));
    });
  const verifyPan = () =>
    // Saves the details (as a draft) first, so the PAN NSE is asked about is the one on screen
    start(async () => {
      const at = await ensure();
      if (!at) return;
      const draft = await saveStep(at, 'details', form, { draft: true });
      if (draft.error && draft.fields?.['pan']) return setPanState({ error: draft.fields['pan'] });
      setPanState(await checkPan(at));
    });
  const verifyAadhaar = () => setAadhaarChecked(verhoeff(form.aadhaar.replace(/\D/g, '')));
  const panChecked = panState.panOnNse !== undefined || (Boolean(p?.panCheckedAt) && panSaved);
  const kraShown = Boolean(kra) && (panSaved || panState.kra !== undefined);
  return (
    <div>
      <Status state={state} />
      <Note>
        Mobile and email aren’t verified with an OTP here. Once you create the investor, NSE sends an approval link with an OTP to this email and mobile, and
        the account opens only after the investor confirms it. Use contact details the investor can open now.
      </Note>
      <div className="mt-5 space-y-6">
        <Section title="Contact">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Mobile number" required>
              <TextInput inputMode="numeric" value={form.mobile} onChange={(e) => set('mobile', e.target.value)} placeholder="10-digit mobile" maxLength={14} />
              <FieldError message={f['mobile']} />
            </Field>
            <Field label="Mobile belongs to" required>
              <SelectInput value={form.mobileBelongsTo} onChange={(e) => set('mobileBelongsTo', e.target.value)}>
                {options.belongsTo.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
              </SelectInput>
            </Field>
            <Field label="Email ID" required>
              <TextInput type="email" value={contact.email} onChange={(e) => setContact((c) => ({ ...c, email: e.target.value }))} placeholder="name@example.com" autoComplete="off" />
              <FieldError message={f['email']} />
            </Field>
            <Field label="Email belongs to" required>
              <SelectInput value={contact.emailBelongsTo} onChange={(e) => setContact((c) => ({ ...c, emailBelongsTo: e.target.value }))}>
                {options.belongsTo.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
              </SelectInput>
            </Field>
          </div>
        </Section>

        <Section title="Investor details">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Full name (as on PAN)" required>
              <TextInput value={form.fullName} onChange={(e) => set('fullName', e.target.value)} placeholder="First middle last" />
              <FieldError message={f['fullName']} />
            </Field>
            <Field label="Date of birth" required>
              <TextInput type="date" value={form.dateOfBirth} onChange={(e) => set('dateOfBirth', e.target.value)} />
              <FieldError message={f['dateOfBirth']} />
            </Field>
            <Field label="Gender" required>
              <SelectInput value={form.gender} onChange={(e) => set('gender', e.target.value)}>
                <option value="M">Male</option>
                <option value="F">Female</option>
                <option value="O">Other</option>
              </SelectInput>
            </Field>
          </div>
        </Section>

        <Section title="PAN">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="PAN" required>
              <TextInput value={form.pan} onChange={(e) => { set('pan', e.target.value.toUpperCase()); setPanState({ error: null }); }} placeholder="ABCPX1234K" maxLength={10} className="uppercase tabular" />
              <FieldError message={f['pan'] ?? panState.error ?? undefined} />
            </Field>
            <Field label="Name as per PAN">
              {/* the name the KRA holds for the PAN, from NSE's KYC check at Verify PAN */}
              <TextInput value={kraShown && kra?.name ? kra.name : ''} placeholder="Fetched after verification" readOnly className="bg-surface-sunken text-ink-soft" />
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={verifyPan} disabled={pending || form.pan.length !== 10 || (!id && !contact.email)}>Verify PAN</Button>
            {panState.panOnNse && panState.panOnNse.length > 0 ? (
              <Pill tone="danger">Already on NSE as {panState.panOnNse.join(', ')}</Pill>
            ) : panChecked ? <Pill tone="success">PAN verified · no client on NSE yet</Pill> : null}
            {kraShown && kra ? (kra.ok ? <Pill tone="success">KYC registered{kra.kra ? ` at ${kra.kra}` : ''}</Pill> : <Pill tone="danger">KYC: {kra.remark}</Pill>) : null}
            {kraShown && kra?.ok && kra.nameMatches === false ? <Pill tone="warn">KRA name differs</Pill> : null}
          </div>
          {panState.kraError ? <p className="text-[12.5px] text-danger">{panState.kraError}</p> : null}
          {kraShown && kra && !kra.ok ? <Note tone="danger">{panState.kraProblem ?? investor?.kyc?.problem ?? 'NSE found no usable KYC for this PAN.'}</Note> : null}
          {kraShown && kra?.ok && kra.nameMatches === false ? (
            <Note tone="warn">The KRA has this PAN as “{kra.name}”. Check the name above is the investor’s as on their PAN: NSE and the bank match on it.</Note>
          ) : null}
          <p className="text-[12px] text-ink-muted">
            {id ? '' : 'Needs the email first: it starts the investor. '}Checks that NSE has no client for this PAN yet, then asks NSE whether its KYC is
            registered at a KRA. An investor without KYC must complete it with a KRA first.
          </p>
        </Section>

        <Section title="Aadhaar">
          <Field label="Aadhaar number" required>
            <TextInput
              inputMode="numeric"
              value={form.aadhaar}
              onChange={(e) => { set('aadhaar', e.target.value); setAadhaarChecked(null); }}
              placeholder={p?.aadhaarLast4 ? `Saved: XXXX XXXX ${p.aadhaarLast4} (type again to change)` : '12-digit Aadhaar'}
              maxLength={14}
              className="tabular"
            />
            <FieldError message={f['aadhaar'] ?? (aadhaarChecked === false ? 'This is not a valid Aadhaar number. Check it and try again.' : undefined)} />
          </Field>
          <label className="flex items-start gap-2.5 text-[13.5px] text-ink">
            <input type="checkbox" className="mt-0.5 size-4 accent-brand" checked={form.aadhaarConsent} onChange={(e) => set('aadhaarConsent', e.target.checked)} />
            The investor has consented to the use of Aadhaar for KYC.
          </label>
          <FieldError message={f['aadhaarConsent']} />
          <div className="flex items-center gap-3">
            <Button type="button" onClick={verifyAadhaar} disabled={form.aadhaar.replace(/\D/g, '').length !== 12}>Verify Aadhaar</Button>
            {aadhaarChecked ? <Pill tone="success">Aadhaar number checked</Pill> : null}
          </div>
          <p className="text-[12px] text-ink-muted">Checks the number’s check digit. Only its last 4 digits are kept; the investor proves it is theirs on Digio’s link (DigiLocker).</p>
        </Section>
      </div>
      <Footer back="/investors/new" onDraft={() => save(true)} onContinue={() => save(false)} pending={pending} />
    </div>
  );
}

/** Aadhaar's check digit, as the server checks it. */
function verhoeff(n: string): boolean {
  if (!/^[2-9]\d{11}$/.test(n)) return false;
  const d = [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4, 0, 6, 7, 8, 9, 5], [2, 3, 4, 0, 1, 7, 8, 9, 5, 6], [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
    [4, 0, 1, 2, 3, 9, 5, 6, 7, 8], [5, 9, 8, 7, 6, 0, 4, 3, 2, 1], [6, 5, 9, 8, 7, 1, 0, 4, 3, 2], [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
    [8, 7, 6, 5, 9, 3, 2, 1, 0, 4], [9, 8, 7, 6, 5, 4, 3, 2, 1, 0]];
  const p = [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 5, 7, 6, 2, 8, 3, 0, 9, 4], [5, 8, 0, 3, 7, 9, 6, 1, 4, 2], [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
    [9, 4, 5, 3, 1, 2, 6, 8, 7, 0], [4, 2, 8, 6, 5, 7, 3, 9, 0, 1], [2, 7, 9, 3, 8, 0, 6, 4, 1, 5], [7, 0, 4, 6, 9, 1, 3, 2, 5, 8]];
  let c = 0;
  [...n].reverse().forEach((ch, i) => { c = d[c]![p[i % 8]![Number(ch)]!]!; });
  return c === 0;
}

// --- 3. Profile & address --------------------------------------------------------------------------

export function ProfileStep({ options, investor }: { options: IndividualOptions; investor: IndividualDetail }): React.JSX.Element {
  const p = investor.person;
  const d = investor.details;
  const [form, setForm] = useState({
    taxStatus: 'RESIDENT', countryOfBirth: p.countryOfBirth === 'IN' ? 'India' : p.countryOfBirth || 'India', placeOfBirth: p.placeOfBirth,
    taxResidentIndiaOnly: p.taxResidentIndiaOnly, pep: p.pep || 'N', occupation: p.occupation || '02', incomeSlab: d.incomeSlab || '',
    address1: d.address1, address2: d.address2, address3: d.address3, city: d.city, state: d.state, pincode: d.pincode,
  });
  const save = useSave(investor.id, 'profile');
  const set = (k: keyof typeof form, v: string | boolean) => setForm((f) => ({ ...f, [k]: v }));
  const f = save.state.fields ?? {};
  return (
    <div>
      <Status state={save.state} />
      <div className="space-y-6">
        <Section title="Tax status declaration">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Tax status" required>
              <SelectInput value={form.taxStatus} onChange={(e) => set('taxStatus', e.target.value)}>
                <option value="RESIDENT">Resident individual</option>
              </SelectInput>
            </Field>
            <Field label="Country of birth" required>
              <TextInput value={form.countryOfBirth} onChange={(e) => set('countryOfBirth', e.target.value)} placeholder="India" />
              <FieldError message={f['countryOfBirth']} />
            </Field>
            <Field label="Place of birth" required>
              <TextInput value={form.placeOfBirth} onChange={(e) => set('placeOfBirth', e.target.value)} placeholder="Town or city" />
              <FieldError message={f['placeOfBirth']} />
            </Field>
            <Field label="Country of tax residency">
              <TextInput value="India" readOnly className="bg-surface-sunken text-ink-soft" />
            </Field>
            <Field label="Politically exposed person" required>
              <SelectInput value={form.pep} onChange={(e) => set('pep', e.target.value)}>
                {options.pep.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </SelectInput>
            </Field>
          </div>
          <label className="flex items-start gap-2.5 text-[13.5px] text-ink">
            <input type="checkbox" className="mt-0.5 size-4 accent-brand" checked={form.taxResidentIndiaOnly} onChange={(e) => set('taxResidentIndiaOnly', e.target.checked)} />
            The investor declares that they are a tax resident of India only (FATCA / CRS).
          </label>
          <FieldError message={f['taxResidentIndiaOnly']} />
        </Section>

        <Section title="Occupation and income">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Occupation" required>
              <SelectInput value={form.occupation} onChange={(e) => set('occupation', e.target.value)}>
                {options.occupations.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </SelectInput>
            </Field>
            <Field label="Annual income" required>
              <SelectInput value={form.incomeSlab} onChange={(e) => set('incomeSlab', e.target.value)}>
                <option value="">Choose…</option>
                {options.incomeSlabs.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </SelectInput>
              <FieldError message={f['incomeSlab']} />
            </Field>
          </div>
        </Section>

        <Section title="Address">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Address line 1" required>
              <TextInput value={form.address1} onChange={(e) => set('address1', e.target.value)} placeholder="House, street" maxLength={40} />
              <FieldError message={f['address1']} />
            </Field>
            <Field label="Address line 2" required>
              <TextInput value={form.address2} onChange={(e) => set('address2', e.target.value)} placeholder="Area, locality" maxLength={40} />
              <FieldError message={f['address2']} />
            </Field>
            <Field label="Pincode" required>
              <TextInput inputMode="numeric" value={form.pincode} onChange={(e) => set('pincode', e.target.value)} maxLength={6} className="tabular" />
              <FieldError message={f['pincode']} />
            </Field>
            <Field label="City" required>
              <TextInput value={form.city} onChange={(e) => set('city', e.target.value)} maxLength={35} />
              <FieldError message={f['city']} />
            </Field>
            <Field label="State" required>
              <SelectInput value={form.state} onChange={(e) => set('state', e.target.value)}>
                <option value="">Choose…</option>
                {options.states.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </SelectInput>
              <FieldError message={f['state']} />
            </Field>
          </div>
        </Section>
      </div>
      <Footer back={`/investors/new/${investor.id}/details`} onDraft={() => save.run(form, { draft: true })} onContinue={() => save.run(form)} pending={save.pending} />
    </div>
  );
}

// --- 4. Bank & payment ---------------------------------------------------------------------------

export function BankPaymentStep({ investor }: { investor: IndividualDetail }): React.JSX.Element {
  const p = investor.person;
  const d = investor.details;
  const router = useRouter();
  const [bank, setBank] = useState({
    bankHolderName: d.bankHolderName || p.fullName, accountNo: d.accountNo, accountNoConfirm: d.accountNo, ifsc: d.ifsc,
    accountType: d.accountType || 'SB', bankName: p.bankName, bankBranch: p.bankBranch,
  });
  const [upiId, setUpiId] = useState(p.upiId);
  const [upiOk, setUpiOk] = useState<boolean | null>(p.upiId ? true : null);
  const [mandate, setMandate] = useState({ limit: p.mandate ? String(p.mandate.limit) : '', validUntil: p.mandate?.validUntil ?? '', authWith: p.mandate?.authWith ?? 'NET_BANKING' });
  const [ifscError, setIfscError] = useState<string | null>(null);
  const bankSave = useSave(investor.id, 'bank');
  const paySave = useSave(investor.id, 'payment');
  const setB = (k: keyof typeof bank, v: string) => setBank((b) => ({ ...b, [k]: v }));
  const f = { ...(bankSave.state.fields ?? {}), ...(paySave.state.fields ?? {}) };
  const findIfsc = () =>
    bankSave.start(async () => {
      const r = await lookupIfsc(bank.ifsc);
      if (r.ok) {
        setBank((b) => ({ ...b, bankName: r.bank, bankBranch: [r.branch, r.city].filter(Boolean).join(', ') }));
        setIfscError(null);
      } else setIfscError(r.error);
    });
  const payment = () => ({
    upiId,
    mandate: mandate.limit ? { limit: Number(mandate.limit.replace(/[^\d]/g, '')), validUntil: mandate.validUntil || null, authWith: mandate.authWith } : null,
  });
  // Bank first, then payment; Continue moves on only when both saved
  const both = (draft: boolean) =>
    bankSave.start(async () => {
      const b = await saveStep(investor.id, 'bank', bank, { draft, stay: true });
      bankSave.setState(b);
      if (b.error) return;
      const pay = await saveStep(investor.id, 'payment', payment(), { draft, stay: true });
      paySave.setState(pay);
      if (pay.error) return;
      if (draft) bankSave.setState({ error: null, done: 'Draft saved.' });
      else router.push(`/investors/new/${investor.id}/nominee`);
    });
  const saved = d.accountNo && bank.accountNo === d.accountNo && bank.ifsc.toUpperCase() === d.ifsc;
  return (
    <div>
      <Status state={bankSave.state.error ? bankSave.state : paySave.state.error ? paySave.state : bankSave.state} />
      <div className="space-y-6">
        <Section title="Bank account">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Account holder name" required>
              <TextInput value={bank.bankHolderName} onChange={(e) => setB('bankHolderName', e.target.value)} />
              <FieldError message={f['bankHolderName']} />
            </Field>
            <Field label="Account number" required>
              <TextInput inputMode="numeric" value={bank.accountNo} onChange={(e) => setB('accountNo', e.target.value)} className="tabular" />
              <FieldError message={f['accountNo']} />
            </Field>
            <Field label="Confirm account number" required>
              <TextInput inputMode="numeric" value={bank.accountNoConfirm} onChange={(e) => setB('accountNoConfirm', e.target.value)} className="tabular" onPaste={(e) => e.preventDefault()} />
              <FieldError message={f['accountNoConfirm']} />
            </Field>
            <Field label="IFSC" required>
              <TextInput value={bank.ifsc} onChange={(e) => setB('ifsc', e.target.value.toUpperCase())} onBlur={() => bank.ifsc.length === 11 && findIfsc()} maxLength={11} className="uppercase tabular" />
              <FieldError message={f['ifsc'] ?? ifscError ?? undefined} />
            </Field>
            <Field label="Bank and branch">
              <TextInput
                value={[bank.bankName, bank.bankBranch].filter(Boolean).join(' · ')}
                onChange={(e) => setB('bankName', e.target.value)}
                placeholder="Filled in from the IFSC"
                readOnly={Boolean(bank.bankName && !ifscError)}
                className={bank.bankName && !ifscError ? 'bg-surface-sunken text-ink-soft' : ''}
              />
            </Field>
            <Field label="Account type" required>
              <SelectInput value={bank.accountType} onChange={(e) => setB('accountType', e.target.value)}>
                <option value="SB">Savings</option>
                <option value="CB">Current</option>
              </SelectInput>
            </Field>
          </div>
        </Section>

        <Section title="Bank verification">
          <p className="text-[13px] text-ink-soft">
            NSE verifies the account itself (PAN-based, penny-less) as soon as the investor approves on NSE’s link, and checks the name matches the PAN.
            The result shows on the investor’s onboarding page. If it fails, upload a cancelled cheque there.
          </p>
          {saved ? <Note tone="success"><b>Bank account saved</b><br />{p.bankName || 'Bank'} ··{d.accountNo.slice(-4)} · {d.ifsc} · waiting for NSE’s check after registration</Note> : null}
        </Section>

        <Section title="Payment methods">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-3 rounded-lg border border-line p-4">
              <h3 className="text-[13.5px] font-semibold text-ink">UPI</h3>
              <Field label="UPI ID">
                <TextInput value={upiId} onChange={(e) => { setUpiId(e.target.value.trim().toLowerCase()); setUpiOk(null); }} placeholder="name@bank" />
                <FieldError message={f['upiId'] ?? (upiOk === false ? 'Enter a UPI ID like name@bank.' : undefined)} />
              </Field>
              <div className="flex items-center gap-3">
                <Button type="button" size="sm" onClick={() => setUpiOk(/^[a-z0-9._-]{2,256}@[a-z][a-z0-9.-]{1,64}$/.test(upiId))} disabled={!upiId}>Verify UPI ID</Button>
                {upiOk ? <Pill tone="success">UPI ID added</Pill> : null}
              </div>
              <p className="text-[12px] text-ink-muted">Kept for the investor’s payments. NSE takes UPI at each payment, not at registration.</p>
            </div>
            <div className="space-y-3 rounded-lg border border-line p-4">
              <h3 className="text-[13.5px] font-semibold text-ink">NACH / e-mandate</h3>
              <Field label="Mandate limit (₹ per debit)">
                <TextInput inputMode="numeric" value={mandate.limit} onChange={(e) => setMandate((m) => ({ ...m, limit: e.target.value }))} placeholder="e.g. 50000" className="tabular" />
                <FieldError message={f['mandateLimit']} />
              </Field>
              <Field label="Valid until">
                <TextInput type="date" value={mandate.validUntil} onChange={(e) => setMandate((m) => ({ ...m, validUntil: e.target.value }))} />
                <FieldError message={f['mandateValidUntil']} />
              </Field>
              <Field label="Authenticate with">
                <SelectInput value={mandate.authWith} onChange={(e) => setMandate((m) => ({ ...m, authWith: e.target.value }))}>
                  <option value="NET_BANKING">Net banking</option>
                  <option value="DEBIT_CARD">Debit card</option>
                  <option value="AADHAAR">Aadhaar</option>
                </SelectInput>
              </Field>
              <div className="flex items-center gap-3">
                <Button type="button" size="sm" disabled>Send mandate link to investor</Button>
                {mandate.limit ? <Pill tone="warn">Set up once active</Pill> : null}
              </div>
            </div>
          </div>
          <Note>The investor approves the mandate with their bank. It can be registered on NSE once their account is active; its status shows on the onboarding page.</Note>
        </Section>
      </div>
      <Footer back={`/investors/new/${investor.id}/profile`} onDraft={() => both(true)} onContinue={() => both(false)} pending={bankSave.pending} />
    </div>
  );
}

// --- 5. Nominee ---------------------------------------------------------------------------------------

export function NomineeStep({ options, investor }: { options: IndividualOptions; investor: IndividualDetail }): React.JSX.Element {
  const p = investor.person;
  const [skip, setSkip] = useState(p.nomineeOptOut === true);
  const [rows, setRows] = useState<IndividualNominee[]>(p.nominees.length ? p.nominees : [{ name: '', relationship: '20', dateOfBirth: '', share: 100 }]);
  const save = useSave(investor.id, 'nominees');
  const f = save.state.fields ?? {};
  const set = (i: number, k: keyof IndividualNominee, v: string) =>
    setRows((list) => list.map((n, j) => (j === i ? { ...n, [k]: k === 'share' ? Number(v.replace(/\D/g, '')) : v } : n)));
  const body = () => ({ skip, nominees: skip ? [] : rows });
  return (
    <div>
      <Status state={save.state} />
      <Note>Adding a nominee is optional. The investor confirms the nomination, or opting out, with NSE’s OTP on the approval link.</Note>
      <div className="mt-5 flex gap-6 text-[13.5px] text-ink">
        <label className="flex items-center gap-2"><input type="radio" className="accent-brand" checked={!skip} onChange={() => setSkip(false)} /> Add a nominee</label>
        <label className="flex items-center gap-2"><input type="radio" className="accent-brand" checked={skip} onChange={() => setSkip(true)} /> Skip for now</label>
      </div>
      {skip ? null : (
        <div className="mt-5 space-y-4">
          {rows.map((n, i) => (
            <div key={i} className="grid gap-4 rounded-lg border border-line p-4 sm:grid-cols-[1.4fr_1fr_1fr_0.6fr_auto]">
              <Field label="Nominee name" required>
                <TextInput value={n.name} onChange={(e) => set(i, 'name', e.target.value)} />
                <FieldError message={f[`nominees.${i}.name`]} />
              </Field>
              <Field label="Relationship" required>
                <SelectInput value={n.relationship} onChange={(e) => set(i, 'relationship', e.target.value)}>
                  {options.relationships.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </SelectInput>
              </Field>
              <Field label="Date of birth" required>
                <TextInput type="date" value={n.dateOfBirth} onChange={(e) => set(i, 'dateOfBirth', e.target.value)} />
                <FieldError message={f[`nominees.${i}.dateOfBirth`]} />
              </Field>
              <Field label="Share %" required>
                <TextInput inputMode="numeric" value={Number.isFinite(n.share) ? String(n.share) : ''} onChange={(e) => set(i, 'share', e.target.value)} className="tabular" />
                <FieldError message={f[`nominees.${i}.share`]} />
              </Field>
              <div className="flex items-end pb-1">
                {rows.length > 1 ? (
                  <button type="button" onClick={() => setRows((list) => list.filter((_, j) => j !== i))} className="rounded-md p-2 text-ink-muted hover:bg-surface-sunken hover:text-danger" aria-label="Remove nominee">
                    <Trash2 className="size-4" />
                  </button>
                ) : null}
              </div>
            </div>
          ))}
          <FieldError message={f['nominees']} />
          {rows.length < 3 ? (
            <Button type="button" icon={<Plus className="size-4" />} onClick={() => setRows((list) => [...list, { name: '', relationship: '20', dateOfBirth: '', share: 0 }])}>
              Add another nominee
            </Button>
          ) : null}
        </div>
      )}
      <Footer
        back={`/investors/new/${investor.id}/bank`}
        onContinue={() => save.run(body())}
        pending={save.pending}
        extra={skip ? null : <Button type="button" variant="ghost" onClick={() => save.run({ skip: true, nominees: [] })} disabled={save.pending}>Skip</Button>}
      />
    </div>
  );
}
