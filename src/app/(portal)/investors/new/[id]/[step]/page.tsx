import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';

import { NoAccess } from '@/components/ui/no-access';
import { ReviewStep } from '@/features/individuals/components/review';
import { BankPaymentStep, DetailsStep, NomineeStep, ProfileStep } from '@/features/individuals/components/steps';
import { doneSteps, WizardShell } from '@/features/individuals/components/wizard-shell';
import { ApiError } from '@/lib/api/errors';
import { getIndividual, getIndividualOptions } from '@/lib/api/individuals';
import { hasPermission } from '@/lib/auth/session';
import type { IndividualDetail } from '@/types/admin-api.types';

export const metadata: Metadata = { title: 'Add investor · RiSips Admin' };

const Uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Each screen: its place in the stepper and its subtitle. */
const Screens = {
  details: { n: 1, subtitle: 'Individual (adult) · Contact, PAN and Aadhaar' },
  profile: { n: 2, subtitle: 'Individual (adult) · Tax status, occupation, income and address' },
  bank: { n: 3, subtitle: 'Individual (adult) · Bank account, UPI and mandate' },
  nominee: { n: 4, subtitle: 'Individual (adult) · Nominee (optional)' },
  review: { n: 5, subtitle: 'Individual (adult) · Review the details, run the Digio check and create the investor' },
} as const;

type Props = { params: Promise<{ id: string; step: string }> };

export default async function IndividualStepPage({ params }: Props): Promise<React.JSX.Element> {
  if (!(await hasPermission('hufs.manage'))) return <NoAccess what="adding investors" />;
  const { id, step } = await params;
  // The email was its own step until 4 Dec 2026; it is on Investor details now.
  if (step === 'email' && Uuid.test(id)) redirect(`/investors/new/${id}/details`);
  if (!Uuid.test(id) || !(step in Screens)) notFound();
  let investor: IndividualDetail;
  try {
    investor = await getIndividual(id);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
  // Once NSE has the investor the form is done: the onboarding page takes over.
  if (investor.steps.ucc?.ok || investor.status === 'CANCELLED') redirect(`/investors/onboarding/${id}`);
  const options = await getIndividualOptions();
  const screen = Screens[step as keyof typeof Screens];
  return (
    <WizardShell current={screen.n} done={doneSteps(investor.missing, screen.n)} subtitle={screen.subtitle}>
      {step === 'details' ? <DetailsStep options={options} investor={investor} />
          : step === 'profile' ? <ProfileStep options={options} investor={investor} />
            : step === 'bank' ? <BankPaymentStep investor={investor} />
              : step === 'nominee' ? <NomineeStep options={options} investor={investor} />
                : <ReviewStep investor={investor} options={options} />}
    </WizardShell>
  );
}
