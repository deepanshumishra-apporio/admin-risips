import { KycStages, RejectionCategories } from '@/types/admin-api.types';

// The KYC queues' URL parameters as an Investors book query: the same for the table and its CSV.

export type QueueKind = 'pending' | 'rejected';
export type Params = Record<string, string | string[] | undefined>;

export const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] ?? '' : v ?? '');
const Types: readonly string[] = ['ADULT', 'MINOR', 'HUF', 'CORPORATE'];

/** The book query for a queue, from the page's own URL. */
export function queueQuery(kind: QueueKind, params: Params): Record<string, string | string[] | undefined> {
  const type = first(params['type']);
  const stage = first(params['stage']);
  const reason = first(params['reason']);
  return {
    kyc: kind === 'pending' ? 'PENDING' : 'REJECTED',
    type: Types.includes(type) ? type : undefined,
    stage: kind === 'pending' && (KycStages as readonly string[]).includes(stage) ? stage : undefined,
    reason: kind === 'rejected' && (RejectionCategories as readonly string[]).includes(reason) ? reason : undefined,
    // oldest first unless asked otherwise: the longest wait is the first to chase
    sort: first(params['sort']) || 'oldest',
    search: first(params['search']) || undefined,
  };
}

