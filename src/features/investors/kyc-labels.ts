import type { BadgeTone } from '@/components/ui/badge';
import type { BookType, KycStage, RejectionCategory } from '@/types/admin-api.types';

// Shared by the Pending KYC and KYC Rejections pages, their filters and their CSV.

export const TypeLabel: Record<BookType, { label: string; tone: BadgeTone }> = {
  ADULT: { label: 'Individual (adult)', tone: 'brand' },
  MINOR: { label: 'Individual (minor)', tone: 'brand' },
  HUF: { label: 'HUF', tone: 'violet' },
  CORPORATE: { label: 'Corporate', tone: 'success' },
};

/** Where a pending KYC stands. */
export const StageLabel: Record<KycStage, string> = {
  IDENTITY_CHECK: 'Identity check',
  BANK_VERIFICATION: 'Bank verification',
  UNDER_REVIEW: 'Under review',
};

/** The Reason filter's groups, as short as the table's pills. */
export const ReasonLabel: Record<RejectionCategory, string> = {
  NAME_MISMATCH: 'PAN and name do not match',
  PAN: 'PAN not verified',
  AADHAAR: 'Aadhaar details do not match',
  BANK: 'Bank account not verified',
  SELFIE: 'Selfie check failed',
  KRA: 'No usable KYC at the KRA',
  NSE_KYC: 'NSE rejected the KYC',
  OTHER: 'Other',
};

/** The type select of both pages: the book's `type` values. */
export const TypeChoices: [string, string][] = [['', 'All'], ['ADULT', 'Individual (adult)'], ['HUF', 'HUF'], ['CORPORATE', 'Corporate']];

/** "3 days" from an ISO time to now (at least "today"). */
export function waitedSince(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return '—';
  const days = Math.floor((now - Date.parse(iso)) / 86_400_000);
  return days <= 0 ? 'today' : days === 1 ? '1 day' : `${days} days`;
}
