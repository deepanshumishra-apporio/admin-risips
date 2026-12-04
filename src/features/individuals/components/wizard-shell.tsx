import { Check } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { cn } from '@/utils/cn';

/** The six steps of Add investor (individual, adult). The type step is done once the investor exists. */
export const WizardSteps = ['Investor type', 'Investor details', 'Profile & address', 'Bank & payment', 'Nominee', 'Review'] as const;

/** Each screen's fields, to tell a done step from one still missing something (IndividualDetail.missing). */
export const StepFields: Record<number, (key: string) => boolean> = {
  1: (k) => ['email', 'emailBelongsTo', 'mobile', 'mobileBelongsTo', 'fullName', 'dateOfBirth', 'gender', 'pan', 'aadhaar', 'aadhaarConsent'].includes(k),
  2: (k) => ['taxStatus', 'countryOfBirth', 'placeOfBirth', 'taxResidentIndiaOnly', 'occupation', 'pep', 'incomeSlab', 'address1', 'address2', 'city', 'state', 'pincode'].includes(k),
  3: (k) => ['bankHolderName', 'accountNo', 'accountNoConfirm', 'ifsc', 'upiId', 'mandateLimit', 'mandateValidUntil'].includes(k),
  4: (k) => k.startsWith('nominees'),
};

/** The steps done so far: those with nothing missing, up to the screen being shown. */
export function doneSteps(missing: Record<string, string> | null, current: number): Set<number> {
  const done = new Set<number>([0]);
  if (!missing) return done;
  for (let i = 1; i <= 4; i += 1) {
    const open = Object.keys(missing).some((k) => StepFields[i]!(k));
    if (!open && i < current) done.add(i);
  }
  return done;
}

/** The step list, on one line: a tick for each done step, the current one in blue. */
export function Stepper({ current, done }: { current: number; done: Set<number> }): React.JSX.Element {
  return (
    <ol className="flex w-full items-center border-b border-line pb-4" aria-label="Steps">
      {WizardSteps.map((label, i) => {
        const isDone = done.has(i) && i !== current;
        const active = i === current;
        return (
          <li key={label} className={cn('flex min-w-0 items-center gap-1.5', i > 0 && 'flex-1')}>
            {/* the connector stretches, so all six steps always fit on one line */}
            {i > 0 ? <span className="mx-1.5 h-px min-w-2 flex-1 bg-line-strong" aria-hidden /> : null}
            <span
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-full border text-[11.5px] font-semibold',
                active ? 'border-brand bg-brand text-white' : isDone ? 'border-success/30 bg-success-soft text-success' : 'border-line-strong bg-surface text-ink-muted',
              )}
              aria-current={active ? 'step' : undefined}
            >
              {isDone ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
            </span>
            {/* below 1280px only the current step keeps its label, so the six never run into each other */}
            <span className={cn('shrink-0 whitespace-nowrap text-[12.5px]', active ? 'font-semibold text-ink' : 'hidden text-ink-soft xl:inline')}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** The page around a step: breadcrumb, title, the step's subtitle, the stepper and the card. */
export function WizardShell({ current, done, subtitle, children }: { current: number; done: Set<number>; subtitle: string; children: ReactNode }): React.JSX.Element {
  return (
    <div className="mx-auto max-w-[1120px]">
      <nav aria-label="Breadcrumb" className="mb-3 text-[13px] text-ink-muted">
        <Link href="/investors" className="text-brand hover:underline">Investors</Link> / <span className="text-ink-soft">Add investor</span>
      </nav>
      <h1 className="text-[22px] font-semibold tracking-[-0.015em] text-ink">Add investor</h1>
      <p className="mt-1 mb-5 text-[13.5px] text-ink-muted">{subtitle}</p>
      <div className="rounded-xl border border-line bg-surface px-6 pt-5 pb-6 shadow-sm">
        <Stepper current={current} done={done} />
        <div className="pt-5">{children}</div>
      </div>
    </div>
  );
}

/** A titled block inside a step (Mobile, Investor details, PAN …). */
export function Section({ title, children, className }: { title: string; children: ReactNode; className?: string }): React.JSX.Element {
  return (
    <section className={cn('space-y-4 border-b border-line pb-6 last:border-b-0', className)}>
      <h2 className="text-[14.5px] font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}

/** A small pill after a check button: "PAN verified", "UPI ID added" … */
export function Pill({ tone, children }: { tone: 'success' | 'warn' | 'danger' | 'neutral'; children: ReactNode }): React.JSX.Element {
  const toneClass = { success: 'bg-success-soft text-success', warn: 'bg-warn-soft text-warn', danger: 'bg-danger-soft text-danger', neutral: 'bg-surface-sunken text-ink-soft' }[tone];
  return <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-medium', toneClass)}>{children}</span>;
}

/** A field's own error, under it. */
export function FieldError({ message }: { message?: string | undefined }): React.JSX.Element | null {
  return message ? <span className="mt-1.5 block text-[12px] text-danger">{message}</span> : null;
}

/** The light-blue note bar of the designs. */
export function Note({ children, tone = 'brand' }: { children: ReactNode; tone?: 'brand' | 'success' | 'warn' | 'danger' }): React.JSX.Element {
  const toneClass = {
    brand: 'bg-brand-soft text-brand-deep', success: 'border border-success/25 bg-success-soft text-success',
    warn: 'border border-warn/30 bg-warn-soft text-warn', danger: 'border border-danger/25 bg-danger-soft text-danger',
  }[tone];
  return <div className={cn('rounded-lg px-4 py-3 text-[13px] leading-relaxed', toneClass)}>{children}</div>;
}
