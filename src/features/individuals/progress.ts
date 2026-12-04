import type { IndividualDetail } from '@/types/admin-api.types';
import { formatDate } from '@/utils/format';

// Shared by the onboarding page (its badge, on the server) and its client view.
export type Mark = 'done' | 'current' | 'pending' | 'failed';
export type Item = { title: string; sub: string; mark: Mark };

/** Where the investor stands, from what was entered and what NSE last reported. */
export function progressOf(inv: IndividualDetail) {
  const p = inv.person;
  const d = inv.details;
  const nse = inv.nse;
  const onNse = Boolean(inv.steps.ucc?.ok && inv.steps.fatca?.ok);
  const approved = inv.status === 'ACTIVE' || nse?.authorised === true;
  const bank = (nse?.bankStatus ?? '').toUpperCase();
  const bankOk = bank === 'ACTIVE';
  const bankFailed = Boolean(bank && bank !== 'ACTIVE' && bank !== 'PENDING');
  const aofDoc = inv.documents.AOF;
  const aofRejected = [nse?.aof?.cams, nse?.aof?.kfin].find((s) => s?.status === 'REJECTED') ?? null;
  const aofAccepted = nse?.aof?.cams.status === 'ACCEPTED' || nse?.aof?.kfin.status === 'ACCEPTED';
  const aofUploaded = Boolean(aofDoc?.ok) || aofAccepted;
  // NSE records the investor's eLog (online consent) when they approve with the OTP: then no signed AOF is needed.
  const elog = nse?.elog === true;
  const consentOnFile = elog || aofUploaded;
  const kra = p.kra ?? null;
  const kycFailed = Boolean(nse?.kyc?.failed);
  // NSE's own KYC report on the client, or else the KRA's answer at "Verify PAN" (NSE has no report row for many).
  const kycDone = !kycFailed && (Boolean(nse?.kyc && /VALIDATED|REGISTERED|VERIFIED|SUCCESS/i.test(nse.kyc.status)) || kra?.ok === true);
  const ready = inv.status === 'ACTIVE' && approved && bankOk && kycDone && consentOnFile && !aofRejected;
  const nominee = p.nomineeOptOut ? 'Skipped' : p.nominees.map((n) => `${n.name} (${n.share}%)`).join(', ') || '—';
  const digio = inv.digio?.configured ? inv.digio : null;
  const bankCheck = digio?.check?.result?.bank ?? null;
  const items: Item[] = [
    { title: 'Email added (confirmed on NSE’s OTP link)', sub: d.email, mark: 'done' },
    { title: 'Mobile added (confirmed on NSE’s OTP link)', sub: d.mobile ? `+91 ${d.mobile}` : '—', mark: 'done' },
    {
      title: p.panCheckedAt || onNse ? 'PAN checked' : 'PAN added',
      sub: [inv.pan || '—', kra ? (kra.ok ? `KYC registered${kra.kra ? ` at ${kra.kra}` : ''}` : `KYC: ${kra.remark}`) : 'KYC not checked at the KRA'].join(' · '),
      // a draft whose PAN nobody verified yet is still to do, not done
      mark: kra && !kra.ok ? 'failed' : p.panCheckedAt || onNse ? 'done' : 'current',
    },
    { title: 'Aadhaar consent recorded', sub: p.aadhaarLast4 ? `Last 4: ${p.aadhaarLast4}` : '—', mark: 'done' },
    ...(digio ? [{
      title: 'PAN, Aadhaar and bank verified (Digio)',
      sub: digio.passed
        ? `Passed${digio.check?.finishedAt ? ` ${formatDate(digio.check.finishedAt)}` : ''}${bankCheck ? ` · penny drop on ··${bankCheck.accountLast4}` : ''}`
        : digio.check?.problems[0] ?? digio.blocker ?? 'Not run',
      mark: (digio.passed ? 'done' : digio.state === 'FAILED' || digio.state === 'EXPIRED' ? 'failed' : onNse ? 'done' : 'current') as Mark,
    }] : []),
    { title: 'Tax status, occupation, income and address', sub: 'FATCA / CRS declared', mark: 'done' },
    { title: 'Nominee', sub: nominee, mark: 'done' },
    {
      title: 'Registered on NSE',
      sub: onNse ? `Client ${d.clientCode} · UCC and FATCA accepted` : inv.status === 'NSE_FAILED' ? (inv.lastError ?? 'NSE refused it') : 'Not sent yet',
      mark: onNse ? 'done' : inv.status === 'NSE_FAILED' ? 'failed' : 'current',
    },
    {
      title: 'Investor approval on NSE (OTP)',
      sub: approved ? 'Email and mobile confirmed with NSE’s OTP' : 'Waiting for the investor to open NSE’s link and enter the OTP',
      mark: approved ? 'done' : onNse ? 'current' : 'pending',
    },
    {
      title: 'Bank account verified by NSE',
      sub: bankOk ? `${p.bankName || 'Bank'} ··${d.accountNo.slice(-4)}${nse?.bankRemark ? ` · ${nse.bankRemark}` : ''}` : bankFailed ? `${nse?.bankStatus}${nse?.bankRemark ? `: ${nse.bankRemark}` : ''}` : 'Runs after the investor approves',
      mark: bankOk ? 'done' : bankFailed ? 'failed' : approved ? 'current' : 'pending',
    },
    { title: 'UPI ID added', sub: p.upiId || 'None', mark: p.upiId ? 'done' : 'pending' },
    {
      title: 'Mandate (NACH) approval',
      sub: p.mandate ? `₹${p.mandate.limit.toLocaleString('en-IN')} per debit · set up once the account is active` : 'None asked for',
      mark: p.mandate ? (ready ? 'current' : 'pending') : 'done',
    },
    {
      // NSE needs a consent record on file for a non-demat order: the eLog it records at the investor's OTP approval,
      // or a signed AOF. Proven on clients 0019 and 0020: the eLog alone, no AOF.
      title: 'Consent on file with NSE (eLog)',
      sub: aofRejected ? `The signed AOF was rejected: ${aofRejected.remark ?? 'see the registrar’s remark'}. Upload a clear, fully signed copy.`
        : elog ? 'NSE recorded the investor’s online consent when they approved. No signed AOF needed.'
          : aofUploaded ? `Signed AOF uploaded${aofDoc?.uploadedAt ? ` ${formatDate(aofDoc.uploadedAt)}` : ''}${aofAccepted ? ' · accepted' : ''}`
            : approved ? 'NSE shows no eLog yet. Refresh in a few minutes; if it stays missing, upload the AOF the investor signed.'
              : 'NSE records it when the investor approves on its link',
      mark: aofRejected ? 'failed' : consentOnFile ? 'done' : approved ? 'current' : 'pending',
    },
    {
      title: 'KYC',
      sub: kycFailed ? `${nse?.kyc?.status}${nse?.kyc?.remark ? `: ${nse.kyc.remark}` : ''}`
        : nse?.kyc && kycDone ? `${nse.kyc.status}`
          : kycDone ? `Registered at the KRA${kra?.kra ? ` (${kra.kra})` : ''}, checked before registering`
            : kra && !kra.ok ? `${kra.remark}: the investor must complete KYC with a KRA` : 'Checked at the KRA with Verify PAN',
      mark: kycDone ? 'done' : kycFailed || (kra && !kra.ok) ? 'failed' : 'pending',
    },
  ];
  return { items, ready, approved, onNse, aofRejected, aofUploaded, consentOnFile, elog };
}
