import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import {
  getClientIp,
  logSecurityEvent,
  verifyBearerRequestAsync,
  verifyStepUpRequestAsync,
} from '@/lib/server/auth';
import { callAppsScript, invalidatePublicBundleCache } from '@/lib/server/gasClient';

export const dynamic = 'force-dynamic';

const ALLOWED_ACTIONS = new Set([
  'ping',
  'bootstrap',
  'upsertRow',
  'deleteRow',
  'bulkDeleteRows',
  'bulkUpdateRows',
  'createWorkspace',
  'updateWorkspace',
  'deleteWorkspace',
  'restoreWorkspace',
  'auditStorage',
  'cleanupDriveFolders',
  'saveSchemaField',
  'deleteSchemaField',
  'uploadMedia',
  'updateMedia',
  'deleteMedia',
  'updateConfig',
  'updatePublicProfile',
]);

const PUBLIC_CACHE_INVALIDATING_TABS = new Set([
  'Public_Profile',
  'Public_Projects',
  'Public_Experience',
  'Writings',
  'Plan_Nodes',
  'Knowledge_Notes',
  'Media_Index',
]);

function requiresStepUpVerification(action: string, payload: Record<string, unknown>): boolean {
  if (action === 'deleteWorkspace' && Boolean(payload.hardDelete)) return true;
  if (action === 'cleanupDriveFolders') return true;
  if (action === 'bulkDeleteRows') return true;
  if (action === 'updateConfig') return true;
  if (action === 'updatePublicProfile') return true;
  if (action === 'saveSchemaField' || action === 'deleteSchemaField') return true;
  if (action === 'deleteRow' && String(payload.sheetName || '') === 'Finance_Accounts') return true;
  if (action === 'upsertRow' && String(payload.sheetName || '') === 'Finance_Accounts') return true;
  return false;
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!(await verifyBearerRequestAsync(req))) {
    return NextResponse.json(
      { ok: false, error: 'Unauthorized: Missing or invalid session token' },
      { status: 401 },
    );
  }

  let body: { action?: unknown; payload?: unknown } = {};
  try {
    body = (await req.json()) as { action?: unknown; payload?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON body.' }, { status: 400 });
  }

  const action = typeof body.action === 'string' ? body.action.trim() : '';
  const payload =
    body.payload && typeof body.payload === 'object'
      ? ({ ...(body.payload as Record<string, unknown>) })
      : {};

  if (!ALLOWED_ACTIONS.has(action)) {
    return NextResponse.json({ ok: false, error: `Unsupported action: ${action}` }, { status: 400 });
  }

  // Server-enforced Step-Up Verification Gate for destructive & critical mutations
  if (requiresStepUpVerification(action, payload)) {
    const stepUpOk = await verifyStepUpRequestAsync(req);
    if (!stepUpOk) {
      return NextResponse.json(
        {
          ok: false,
          stepUpRequired: true,
          error: 'Step-up security verification (Password / PIN) is required for this action.',
        },
        { status: 403 },
      );
    }
  }

  // Protect internal server security keys from arbitrary updateConfig tampering
  if (action === 'updateConfig') {
    delete payload.security_pin_hash;
    delete payload.session_epoch;
  }

  if (action === 'uploadMedia') {
    const base64Data = typeof payload.base64Data === 'string' ? payload.base64Data : '';
    const mimeType = typeof payload.mimeType === 'string' ? payload.mimeType : '';
    if (!base64Data || base64Data.length > 10 * 1024 * 1024) {
      return NextResponse.json(
        {
          ok: false,
          error: 'File is empty or exceeds the 7MB upload limit for Apps Script bridge.',
        },
        { status: 400 },
      );
    }
    if (!mimeType || mimeType.includes('javascript') || mimeType.includes('html')) {
      return NextResponse.json({ ok: false, error: 'Disallowed file MIME type.' }, { status: 400 });
    }
  }

  const result = await callAppsScript(action, payload);

  if (
    result.ok &&
    (action === 'updatePublicProfile' ||
      action === 'uploadMedia' ||
      action === 'updateMedia' ||
      action === 'deleteMedia' ||
      ((action === 'upsertRow' ||
        action === 'deleteRow' ||
        action === 'bulkDeleteRows' ||
        action === 'bulkUpdateRows') &&
        PUBLIC_CACHE_INVALIDATING_TABS.has(String(payload.sheetName || ''))))
  ) {
    invalidatePublicBundleCache();
    try {
      revalidatePath('/');
    } catch {
      // ignore outside request cache context
    }
  }

  if (result.ok && requiresStepUpVerification(action, payload)) {
    const targetDesc =
      String(payload.sheetName || payload.id || '') ||
      (action === 'updateConfig' ? Object.keys(payload).join(', ') : action);
    void logSecurityEvent({
      event_type: `critical_${action}`,
      ip_address: ip,
      target: targetDesc.slice(0, 120),
      status: 'success',
      details: `Verified execution of ${action}.`,
    });
  }

  if (!result.ok && result.notConfigured) {
    return NextResponse.json(result, { status: 200 });
  }

  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
