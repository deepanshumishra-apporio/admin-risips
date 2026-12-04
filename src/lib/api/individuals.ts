import 'server-only';

import { authedRequest } from '@/lib/auth/session';
import type { IndividualDetail, IndividualOptions, InvestorBook } from '@/types/admin-api.types';

/** An individual being onboarded on NSE (Add investor). */
export function getIndividual(id: string): Promise<IndividualDetail> {
  return authedRequest(`/individuals/${encodeURIComponent(id)}`);
}

export function getIndividualOptions(): Promise<IndividualOptions> {
  return authedRequest('/individuals/options');
}

/** The Investors page's list: app investors and NSE clients together, with the tab counts and the summary. */
export function getInvestorBook(query: Record<string, string | string[] | number | undefined>): Promise<InvestorBook> {
  return authedRequest('/investors/book', { query });
}
