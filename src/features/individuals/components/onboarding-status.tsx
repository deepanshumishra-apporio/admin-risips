'use client';

import { AlertTriangle, Check, Copy, RefreshCw, UploadCloud, X } from 'lucide-react';
import Link from 'next/link';
import { useActionState, useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { refreshHuf, resendHufLink, uploadHufDocument, type HufActionState } from '@/features/hufs/actions';
import type { IndividualDetail } from '@/types/admin-api.types';
import { cn } from '@/utils/cn';
import { progressOf, type Mark } from '@/features/individuals/progress';

const Initial: HufActionState = { error: null };
/** NSE takes the AOF as PDF, JPG or TIFF (not PNG), up to 3 MB through this admin. */
const AofTypes = ['application/pdf', 'image/jpeg', 'image/tiff'];
const MaxBytes = 3 * 1024 * 1024;


function Marker({ mark, n }: { mark: Mark; n: number }): React.JSX.Element {
  return (
    <span className={cn(
      'flex size-6 shrink-0 items-center justify-center rounded-full text-[11.5px] font-semibold',
      mark === 'done' && 'bg-success-soft text-success',
      mark === 'current' && 'bg-brand text-white',
      mark === 'pending' && 'border border-line-strong text-ink-muted',
      mark === 'failed' && 'bg-danger-soft text-danger',
    )}>
      {mark === 'done' ? <Check className="size-3.5" strokeWidth={3} /> : mark === 'failed' ? '!' : n}
    </span>
  );
}

function UploadAof({ id, open, onClose }: { id: string; open: boolean; onClose: () => void }): React.JSX.Element {
  const [state, action, pending] = useActionState(uploadHufDocument, Initial);
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.done) onClose();
  }, [state.done, onClose]);
  const pick = (f: File | undefined) => {
    if (!f) return;
    setProblem(!AofTypes.includes(f.type) ? 'NSE takes the AOF as a PDF, JPG or TIFF (not PNG).' : f.size > MaxBytes ? 'The file is over 3 MB. Scan it at a lower resolution, or as a PDF.' : null);
    setFile(f);
    // keep the chosen file in the form's own input, so the action receives it
    if (input.current && input.current.files?.[0] !== f) {
      const dt = new DataTransfer();
      dt.items.add(f);
      input.current.files = dt.files;
    }
  };
  return (
    <Modal open={open} title="Upload signed AOF" onClose={() => !pending && onClose()} footer={
      <div className="flex justify-end gap-2">
        <Button onClick={onClose} disabled={pending}>Cancel</Button>
        <Button variant="primary" disabled={!file || !!problem || !confirmed || pending} onClick={() => formRef.current?.requestSubmit()}>{pending ? 'Uploading to NSE…' : 'Upload'}</Button>
      </div>
    }>
      <form ref={formRef} action={action} className="space-y-4">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="kind" value="AOF" />
        <p className="text-[13px] text-ink-soft">Upload the AOF after the investor has signed it by hand. It goes to NSE (and from there to CAMS and KFin).</p>
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}
          className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-line-strong bg-surface-sunken px-4 py-6 text-center"
        >
          <UploadCloud className="size-6 text-ink-muted" />
          <p className="text-[13.5px] font-medium text-ink">Drag and drop the signed AOF here</p>
          <p className="text-[12px] text-ink-muted">PDF, JPG or TIFF · up to 3 MB</p>
          <Button type="button" size="sm" onClick={() => input.current?.click()}>Browse files</Button>
          <input ref={input} type="file" name="file" accept=".pdf,.jpg,.jpeg,.tif,.tiff,application/pdf,image/jpeg,image/tiff" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        </div>
        {file ? (
          <div className="flex items-center justify-between gap-3 rounded-md border border-line px-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-ink">{file.name}</p>
              <p className="text-[12px] text-ink-muted">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
            </div>
            <div className="flex items-center gap-2">
              {problem ? <span className="text-[12px] text-danger">{problem}</span> : <span className="rounded-full bg-success-soft px-2 py-0.5 text-[12px] font-medium text-success">Ready to upload</span>}
              <Button type="button" size="sm" variant="ghost" onClick={() => { setFile(null); setProblem(null); if (input.current) input.current.value = ''; }}>Remove</Button>
            </div>
          </div>
        ) : null}
        <label className="flex items-start gap-2.5 text-[13.5px] text-ink">
          <input type="checkbox" className="mt-0.5 size-4 accent-brand" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
          I confirm every page is signed and the scan is clear.
        </label>
        {state.error ? <p className="rounded-md bg-danger-soft px-3 py-2 text-[13px] text-danger" role="alert">{state.error}</p> : null}
      </form>
    </Modal>
  );
}

function ActionButton({ id, action, label, icon }: { id: string; action: typeof refreshHuf; label: string; icon?: React.ReactNode }): React.JSX.Element {
  const [state, run, pending] = useActionState(action, Initial);
  return (
    <form action={run} className="inline-flex flex-col">
      <input type="hidden" name="id" value={id} />
      <Button type="submit" size="sm" disabled={pending} icon={icon}>{pending ? 'Working…' : label}</Button>
      {state.error ? <span className="mt-1 text-[12px] text-danger">{state.error}</span> : state.done ? <span className="mt-1 text-[12px] text-success">{state.done}</span> : null}
    </form>
  );
}

export function OnboardingStatus({ investor }: { investor: IndividualDetail }): React.JSX.Element {
  const [uploading, setUploading] = useState(false);
  const [copied, setCopied] = useState(false);
  const s = progressOf(investor);
  const aofHref = `/investors/new/${investor.id}/aof`;
  const copy = async () => {
    if (!investor.authLink) return;
    await navigator.clipboard.writeText(investor.authLink).catch(() => undefined);
    setCopied(true);
  };
  return (
    <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
      <div className="rounded-xl border border-line bg-surface p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-ink">Onboarding progress</h2>
          {s.onNse ? <ActionButton id={investor.id} action={refreshHuf} label="Refresh from NSE" icon={<RefreshCw className="size-3.5" />} /> : null}
        </div>
        <ol className="space-y-3.5">
          {s.items.map((item, i) => (
            <li key={item.title} className="flex gap-3">
              <Marker mark={item.mark} n={i + 1} />
              <div className="min-w-0">
                <p className={cn('text-[13.5px] font-medium', item.mark === 'failed' ? 'text-danger' : 'text-ink')}>{item.title}</p>
                <p className="text-[12.5px] break-words text-ink-muted">{item.sub}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="space-y-4">
        {s.ready ? (
          <>
            <div className="rounded-xl border border-success/25 bg-success-soft p-5">
              <h3 className="text-[15px] font-semibold text-success">Invest-ready</h3>
              <p className="mt-1 text-[13px] text-success">
                Approved on NSE{s.elog ? ' (eLog on file)' : ''}, bank verified and KYC registered. {investor.person.fullName} can now start investing.
              </p>
            </div>
            <div className="rounded-xl border border-line bg-surface p-5">
              <h3 className="text-[15px] font-semibold text-ink">Next</h3>
              <p className="mt-1 text-[13px] text-ink-soft">NSE has told {investor.details.email} the account is active. Place orders, SIPs and the mandate from the investor’s NSE page.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href={`/onboarding/hufs/${investor.id}/investments`} className="inline-flex h-9.5 items-center rounded-lg bg-brand px-4 text-[13.5px] font-medium text-white hover:bg-brand-strong">View investor</Link>
                <a href={aofHref} className="inline-flex h-9.5 items-center rounded-lg border border-line-strong bg-surface px-4 text-[13.5px] font-medium text-ink hover:bg-surface-sunken">Download AOF</a>
              </div>
            </div>
          </>
        ) : s.aofRejected ? (
          <div className="rounded-xl border border-line bg-surface p-5">
            <div className="rounded-lg border border-danger/25 bg-danger-soft p-4">
              <p className="flex items-center gap-2 text-[14px] font-semibold text-danger"><AlertTriangle className="size-4" /> Signed AOF rejected</p>
              <p className="mt-1 text-[13px] text-danger">{s.aofRejected.remark ?? 'The registrar did not accept it.'} Upload a clear, fully signed copy.</p>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => setUploading(true)}>Upload again</Button>
              <a href={aofHref} className="inline-flex h-9.5 items-center rounded-lg border border-line-strong bg-surface px-4 text-[13.5px] font-medium text-ink hover:bg-surface-sunken">Download AOF</a>
            </div>
          </div>
        ) : (
          <>
            <div className="rounded-xl border border-line bg-surface p-5">
              <h3 className="text-[15px] font-semibold text-ink">Not invest-ready yet</h3>
              <p className="mt-1 text-[13px] text-ink-soft">
                The investor can start investing once they approve on NSE’s link (NSE then records their consent, the eLog) and NSE has verified the bank.
              </p>
            </div>
            {/* An individual's eLog stands in for the signed AOF; the AOF is only needed if NSE shows no eLog after the approval. */}
            {s.approved && !s.consentOnFile ? (
              <div className="rounded-xl border border-warn/30 bg-warn-soft p-5">
                <h3 className="text-[15px] font-semibold text-warn">Signed AOF needed</h3>
                <p className="mt-1 text-[13px] text-warn">
                  The investor approved, but NSE shows no eLog for them. Press Refresh from NSE in a few minutes; if it stays missing, download the AOF, have
                  them sign every page, and upload it.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <a href={aofHref} className="inline-flex h-9.5 items-center rounded-lg border border-line-strong bg-surface px-4 text-[13.5px] font-medium text-ink hover:bg-surface-sunken">Download AOF</a>
                  <Button variant="primary" onClick={() => setUploading(true)}>Upload signed AOF</Button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-line bg-surface p-5">
                <h3 className="text-[15px] font-semibold text-ink">Account opening form <span className="font-normal text-ink-muted">(optional)</span></h3>
                <p className="mt-1 text-[13px] text-ink-soft">
                  Not needed when the investor approves on NSE’s link: NSE records their eLog instead. Keep it for your records, or upload a signed copy if NSE asks for one.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <a href={aofHref} className="inline-flex h-9.5 items-center rounded-lg border border-line-strong bg-surface px-4 text-[13.5px] font-medium text-ink hover:bg-surface-sunken">Download AOF</a>
                  {s.onNse ? <Button onClick={() => setUploading(true)}>{s.aofUploaded ? 'Upload a new copy' : 'Upload signed AOF'}</Button> : null}
                </div>
              </div>
            )}
            {s.onNse && !s.approved ? (
              <div className="rounded-xl border border-line bg-surface p-5">
                <h3 className="text-[15px] font-semibold text-ink">NSE approval link</h3>
                <p className="mt-1 text-[13px] text-ink-soft">NSE sent it to {investor.details.email} and +91 {investor.details.mobile}. The investor opens it and enters the OTP.</p>
                {investor.authLink ? (
                  <div className="mt-3 flex items-center gap-2 rounded-md border border-line bg-surface-sunken px-3 py-2">
                    <span className="min-w-0 flex-1 truncate text-[12.5px] text-ink-soft">{investor.authLink}</span>
                    <button type="button" onClick={copy} className="rounded p-1 text-ink-muted hover:text-ink" aria-label="Copy link">{copied ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}</button>
                  </div>
                ) : investor.authLinkError ? <p className="mt-2 text-[12.5px] text-ink-muted">{investor.authLinkError}</p> : null}
                <div className="mt-3"><ActionButton id={investor.id} action={resendHufLink} label="Resend link" /></div>
              </div>
            ) : null}
          </>
        )}
        {investor.problems.length ? (
          <div className="rounded-xl border border-warn/30 bg-warn-soft p-4">
            <p className="mb-1 flex items-center gap-1.5 text-[13px] font-semibold text-warn"><X className="size-3.5" /> Needs attention</p>
            <ul className="list-disc space-y-1 pl-5 text-[12.5px] text-warn">{investor.problems.map((p) => <li key={p}>{p}</li>)}</ul>
          </div>
        ) : null}
      </div>
      {/* mounted only while open, so each opening starts clean */}
      {uploading ? <UploadAof id={investor.id} open onClose={() => setUploading(false)} /> : null}
    </div>
  );
}
