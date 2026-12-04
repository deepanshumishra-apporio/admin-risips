import type { Metadata } from 'next';

import { NoAccess } from '@/components/ui/no-access';
import { TypeStep } from '@/features/individuals/components/steps';
import { WizardShell } from '@/features/individuals/components/wizard-shell';
import { hasPermission } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'Add investor · RiSips Admin' };

/** Step 1: the investor type. Adults continue here; HUFs and companies open their own NSE onboarding. */
export default async function AddInvestorPage(): Promise<React.JSX.Element> {
  if (!(await hasPermission('hufs.manage'))) return <NoAccess what="adding investors" />;
  return (
    <WizardShell current={0} done={new Set()} subtitle="Choose the type of investor you are onboarding">
      <TypeStep />
    </WizardShell>
  );
}
