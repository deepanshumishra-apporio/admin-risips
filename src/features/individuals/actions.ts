'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { ApiError } from '@/lib/api/errors';
import { authedRequest } from '@/lib/auth/session';
import type { IndividualDetail, IndividualStep, KraCheck } from '@/types/admin-api.types';

/** What a step's form gets back: a message, field messages, or (for a lookup) what was found. */
export type StepState = {
  error: string | null; fields?: Record<string, string>; done?: string | null; panOnNse?: string[];
  /** After "Verify PAN": NSE's KYC check on the PAN at the KRA, or why it didn't answer. */
  kra?: KraCheck | null; kraError?: string | null; kraProblem?: string | null;
};

const Uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const Steps: IndividualStep[] = ['email', 'details', 'profile', 'bank', 'payment', 'nominees'];

/** Where "Continue" goes after each saved step (bank and payment are one screen). */
const NextScreen: Record<IndividualStep, string> = {
  email: 'details', details: 'profile', profile: 'bank', bank: 'bank', payment: 'nominee', nominees: 'review',
};

function failure(error: unknown): StepState {
  if (error instanceof ApiError) {
    const fields = error.details['fields'];
    return fields && typeof fields === 'object' ? { error: error.message, fields: fields as Record<string, string> } : { error: error.message };
  }
  throw error;
}

/** Step 2: the first save starts the investor from the email (and reserves the client code); returns its id. */
export async function startIndividual(email: string, emailBelongsTo: string): Promise<StepState & { id?: string }> {
  try {
    const created = await authedRequest<IndividualDetail>('/individuals', { method: 'POST', body: { email, emailBelongsTo } });
    revalidatePath('/investors', 'layout');
    return { error: null, id: created.id };
  } catch (error) {
    return failure(error);
  }
}

/**
 * Saves one step. `draft`: "Save draft" (keeps half-done fields, stays on the screen); otherwise "Continue" (the step
 * must be right, then the next screen). `stay` keeps the screen after a good save (bank, then payment).
 */
export async function saveStep(id: string, step: IndividualStep, body: Record<string, unknown>, { draft = false, stay = false } = {}): Promise<StepState> {
  if (!Uuid.test(id) || !Steps.includes(step)) return { error: 'That investor could not be found.' };
  try {
    await authedRequest(`/individuals/${id}/steps/${step}`, { method: 'PUT', body: { ...body, draft } });
  } catch (error) {
    return failure(error);
  }
  revalidatePath(`/investors/new/${id}`, 'layout');
  if (draft) return { error: null, done: 'Draft saved.' };
  if (stay) return { error: null };
  redirect(`/investors/new/${id}/${NextScreen[step]}`);
}

/** "Verify PAN": is the PAN already a client on NSE, and is it KYC compliant at a KRA? */
export async function checkPan(id: string): Promise<StepState> {
  if (!Uuid.test(id)) return { error: 'That investor could not be found.' };
  try {
    const r = await authedRequest<IndividualDetail>(`/individuals/${id}/check-pan`, { method: 'POST' });
    revalidatePath(`/investors/new/${id}`, 'layout');
    return { error: null, panOnNse: r.panOnNse ?? [], kra: r.person.kra ?? null, kraError: r.kraError ?? null, kraProblem: r.kyc?.problem ?? null };
  } catch (error) {
    return failure(error);
  }
}

export type IfscResult = { ok: true; bank: string; branch: string; city: string } | { ok: false; error: string };

export async function lookupIfsc(ifsc: string): Promise<IfscResult> {
  const code = ifsc.trim().toUpperCase();
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(code)) return { ok: false, error: 'Enter a valid IFSC (e.g. HDFC0000001).' };
  try {
    const r = await authedRequest<{ bank: string; branch: string; city: string }>(`/individuals/ifsc/${code}`);
    return { ok: true, ...r };
  } catch (error) {
    if (error instanceof ApiError) return { ok: false, error: error.message };
    throw error;
  }
}

/** "Create investor": sends them to NSE (UCC + FATCA); NSE then sends the investor its approval link. */
export async function createIndividual(id: string, allowNewClientCode = false): Promise<StepState> {
  if (!Uuid.test(id)) return { error: 'That investor could not be found.' };
  let r: IndividualDetail;
  try {
    r = await authedRequest<IndividualDetail>(`/individuals/${id}/create`, { method: 'POST', body: { allowNewClientCode } });
  } catch (error) {
    return failure(error);
  }
  revalidatePath('/investors', 'layout');
  if (r.status === 'NSE_FAILED') return { error: r.lastError ?? 'NSE did not accept it.' };
  redirect(`/investors?created=${id}`);
}

export async function cancelIndividual(id: string): Promise<StepState> {
  if (!Uuid.test(id)) return { error: 'That investor could not be found.' };
  try {
    await authedRequest(`/individuals/${id}/cancel`, { method: 'POST' });
  } catch (error) {
    return failure(error);
  }
  revalidatePath('/investors', 'layout');
  redirect('/investors');
}

/** The Digio check: the investor verifies their PAN card, Aadhaar (DigiLocker) and bank (₹1) on the link Digio texts them. */
export async function startDigio(id: string, restart = false): Promise<StepState> {
  if (!Uuid.test(id)) return { error: 'That investor could not be found.' };
  try {
    await authedRequest(`/individuals/${id}/digio`, { method: 'POST', body: { restart } });
  } catch (error) {
    return failure(error);
  }
  revalidatePath(`/investors/new/${id}`, 'layout');
  return { error: null, done: 'Digio has texted the investor the link.' };
}

/** Reads the Digio check again (the NSE backend also does, every 10 minutes). */
export async function refreshDigio(id: string): Promise<StepState> {
  if (!Uuid.test(id)) return { error: 'That investor could not be found.' };
  try {
    await authedRequest(`/individuals/${id}/digio/refresh`, { method: 'POST' });
  } catch (error) {
    return failure(error);
  }
  revalidatePath(`/investors/new/${id}`, 'layout');
  return { error: null };
}

/**
 * KYC Rejections → "Resubmit for KYC": saves the corrected details, then checks again what refused them: a new Digio
 * check (attempt n + 1), or NSE's KRA check on the PAN. The remark goes into the investor's history and the audit log.
 * `draft`: "Save draft" only saves (half-done fields allowed), nothing is checked.
 */
export async function resubmitKyc(id: string, details: Record<string, unknown>, remark: string, { draft = false, recheck = 'DIGIO' as 'DIGIO' | 'KRA' } = {}): Promise<StepState> {
  if (!Uuid.test(id)) return { error: 'That investor could not be found.' };
  const note = remark.trim();
  if (!draft && note.length < 5) return { error: 'Say what was corrected: the remark goes into the audit log.', fields: { remark: 'Write a remark for the audit log.' } };
  try {
    await authedRequest(`/individuals/${id}/steps/details`, { method: 'PUT', body: { ...details, draft } });
  } catch (error) {
    return failure(error);
  }
  revalidatePath('/investors', 'layout');
  if (draft) return { error: null, done: 'Draft saved. Nothing was sent for checking yet.' };
  try {
    if (recheck === 'KRA') {
      const r = await authedRequest<IndividualDetail>(`/individuals/${id}/check-pan`, { method: 'POST', body: { remark: note } });
      if (r.kraError) return { error: r.kraError };
      if (r.person.kra && !r.person.kra.ok) return { error: r.kyc?.problem ?? `The KRA still has no usable KYC for this PAN (${r.person.kra.remark}).` };
    } else {
      await authedRequest(`/individuals/${id}/digio`, { method: 'POST', body: { restart: true, remark: note } });
    }
  } catch (error) {
    return failure(error);
  }
  revalidatePath('/investors', 'layout');
  redirect(`/investors/new/${id}/review?resubmitted=1`);
}
