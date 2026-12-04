import type { NextRequest } from 'next/server';

import { kycCsv } from '@/features/investors/kyc-export';
import { readSessionToken } from '@/lib/auth/session-cookie';
import { redirectTo } from '@/lib/redirect';

/** The list on screen, with its filters, as a CSV. */
export async function GET(request: NextRequest): Promise<Response> {
  if (!(await readSessionToken())) return redirectTo('/signin');
  return kycCsv('rejected', request);
}
