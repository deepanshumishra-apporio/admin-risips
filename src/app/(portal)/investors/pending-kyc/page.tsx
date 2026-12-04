import type { Metadata } from 'next';

import { NoAccess } from '@/components/ui/no-access';
import { KycQueue } from '@/features/investors/kyc-queue';
import { hasPermission } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'Pending KYC · RiSips Admin' };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Investors whose KYC is still being checked, oldest first. */
export default async function PendingKycPage({ searchParams }: Props): Promise<React.JSX.Element> {
  if (!(await hasPermission('investors.read'))) return <NoAccess what="investor records" />;
  return <KycQueue kind="pending" params={await searchParams} />;
}
