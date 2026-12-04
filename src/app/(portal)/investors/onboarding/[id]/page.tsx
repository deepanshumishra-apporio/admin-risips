import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Badge, type BadgeTone } from '@/components/ui/badge';
import { NoAccess } from '@/components/ui/no-access';
import { OnboardingStatus } from '@/features/individuals/components/onboarding-status';
import { progressOf } from '@/features/individuals/progress';
import { ApiError } from '@/lib/api/errors';
import { getIndividual } from '@/lib/api/individuals';
import { hasPermission } from '@/lib/auth/session';
import type { IndividualDetail } from '@/types/admin-api.types';
import { formatDate } from '@/utils/format';

export const metadata: Metadata = { title: 'Onboarding · RiSips Admin' };

const Uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Props = { params: Promise<{ id: string }> };

/** Where an investor added from the admin stands on NSE: the progress list, the signed AOF and invest-readiness. */
export default async function OnboardingPage({ params }: Props): Promise<React.JSX.Element> {
  if (!(await hasPermission('hufs.manage'))) return <NoAccess what="investor onboarding" />;
  const { id } = await params;
  if (!Uuid.test(id)) notFound();
  let investor: IndividualDetail;
  try {
    investor = await getIndividual(id);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
  const s = progressOf(investor);
  const [label, tone]: [string, BadgeTone] = investor.status === 'CANCELLED' ? ['Cancelled', 'neutral']
    : s.ready ? ['Invest-ready', 'success']
      : s.aofRejected ? ['AOF rejected', 'danger']
        : investor.status === 'NSE_FAILED' ? ['NSE refused it', 'danger']
          : investor.status === 'DRAFT' ? ['Draft', 'neutral'] : ['KYC in progress', 'warn'];
  const name = investor.person.fullName || investor.details.email;
  return (
    <div className="mx-auto max-w-[1100px]">
      <nav aria-label="Breadcrumb" className="mb-3 text-[13px] text-ink-muted">
        <Link href="/investors" className="text-brand hover:underline">Investors</Link> / <span>{name}</span> / <span className="text-ink-soft">Onboarding</span>
      </nav>
      <h1 className="flex flex-wrap items-center gap-2 text-[22px] font-semibold tracking-[-0.015em] text-ink">
        {name} <Badge tone={tone}>{label}</Badge>
      </h1>
      <p className="mt-1 mb-5 text-[13.5px] text-ink-muted">
        Individual (adult) · {investor.clientCode} ·{' '}
        {s.ready && investor.nse?.checkedAt ? `KYC completed, checked ${formatDate(investor.nse.checkedAt)}` : `Created on ${formatDate(investor.createdAt)}`}
        {investor.status === 'DRAFT' || investor.status === 'NSE_FAILED' ? (
          <>
            {' · '}
            <Link href={`/investors/new/${id}/${investor.status === 'DRAFT' ? 'details' : 'review'}`} className="text-brand hover:underline">
              {investor.status === 'DRAFT' ? 'Continue the form' : 'Review and send again'}
            </Link>
          </>
        ) : null}
      </p>
      <OnboardingStatus investor={investor} />
    </div>
  );
}
