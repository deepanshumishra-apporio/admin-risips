import type { Metadata } from 'next';

import { NoAccess } from '@/components/ui/no-access';
import { KycQueue } from '@/features/investors/kyc-queue';
import { hasPermission } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'KYC Rejections · RiSips Admin' };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Investors whose KYC was refused: why, when, and (for NSE individuals not yet registered) a fix to send again. */
export default async function KycRejectionsPage({ searchParams }: Props): Promise<React.JSX.Element> {
  if (!(await hasPermission('investors.read'))) return <NoAccess what="investor records" />;
  return <KycQueue kind="rejected" params={await searchParams} />;
}
