import type { Metadata } from 'next';

import { NoAccess } from '@/components/ui/no-access';
import { DetailsStep } from '@/features/individuals/components/steps';
import { WizardShell } from '@/features/individuals/components/wizard-shell';
import { getIndividualOptions } from '@/lib/api/individuals';
import { hasPermission } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'Add investor · RiSips Admin' };

/** Step 2 for a new adult: contact, PAN and Aadhaar. The first save starts the investor and reserves their NSE client code. */
export default async function NewIndividualPage(): Promise<React.JSX.Element> {
  if (!(await hasPermission('hufs.manage'))) return <NoAccess what="adding investors" />;
  const options = await getIndividualOptions();
  return (
    <WizardShell current={1} done={new Set([0])} subtitle="Individual (adult) · Contact, PAN and Aadhaar">
      <DetailsStep options={options} investor={null} />
    </WizardShell>
  );
}
