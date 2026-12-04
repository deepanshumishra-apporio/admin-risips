import 'server-only';

import { NextResponse, type NextRequest } from 'next/server';

import { queueQuery, type QueueKind } from '@/features/investors/kyc-query';
import { ReasonLabel, StageLabel, TypeLabel } from '@/features/investors/kyc-labels';
import { ApiError } from '@/lib/api/errors';
import { getInvestorBook } from '@/lib/api/individuals';
import { redirectTo } from '@/lib/redirect';
import type { InvestorBookRow } from '@/types/admin-api.types';

/** At most this many rows in one file (the book pages by 100). */
const MaxRows = 5000;

const cell = (v: unknown): string => {
  const s = v === null || v === undefined ? '' : String(v);
  // quote every cell; a leading = + - @ is neutralised so a spreadsheet never runs it as a formula
  return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

const Columns: Record<QueueKind, [string, (r: InvestorBookRow) => unknown][]> = {
  pending: [
    ['Investor', (r) => r.name], ['Type', (r) => TypeLabel[r.type].label], ['PAN (masked)', (r) => r.pan], ['Source', (r) => r.source],
    ['Added by', (r) => r.addedBy], ['Stage', (r) => (r.kycStage ? StageLabel[r.kycStage] : '')], ['Pending since', (r) => r.onboardedAt],
  ],
  rejected: [
    ['Investor', (r) => r.name], ['Type', (r) => TypeLabel[r.type].label], ['PAN (masked)', (r) => r.pan], ['Source', (r) => r.source],
    ['Reason', (r) => (r.kycRejection ? ReasonLabel[r.kycRejection.category] : '')], ['Details', (r) => r.kycRejection?.reason],
    ['Rejected on', (r) => r.kycRejection?.at], ['Attempts', (r) => r.kycRejection?.attempts], ['Fixable here', (r) => (r.kycRejection?.fixable ? 'Yes' : 'No')],
  ],
};

/**
 * A KYC queue as on screen (same filters, every page) as a CSV. It holds what the list shows, with the PAN masked;
 * the rows come from the Investors book, which needs investors.read.
 */
export async function kycCsv(kind: QueueKind, request: NextRequest): Promise<Response> {
  const query = queueQuery(kind, Object.fromEntries(request.nextUrl.searchParams));
  const rows: InvestorBookRow[] = [];
  try {
    for (let cursor = 0; rows.length < MaxRows;) {
      const page = await getInvestorBook({ ...query, limit: 100, cursor });
      rows.push(...page.items);
      if (!page.nextCursor || !page.items.length) break;
      cursor += page.items.length;
    }
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.isUnauthenticated) return redirectTo('/auth/expired');
      if (error.code === 'MFA_REQUIRED') return redirectTo('/signin/mfa');
      return new NextResponse(error.message, { status: error.status, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }
    throw error;
  }
  const cols = Columns[kind];
  const body = [cols.map(([h]) => cell(h)).join(','), ...rows.map((r) => cols.map(([, get]) => cell(get(r))).join(','))].join('\r\n');
  const day = new Date().toISOString().slice(0, 10);
  return new NextResponse(`﻿${body}\r\n`, {
    status: 200,
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="risips-${kind === 'pending' ? 'pending-kyc' : 'kyc-rejections'}-${day}.csv"`,
      'cache-control': 'no-store, private',
    },
  });
}
