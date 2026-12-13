import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  getClientIp,
  hashSecurityPin,
  logSecurityEvent,
  syncSecurityStateFromGas,
  updateCachedSecurityState,
  verifyAdminPassword,
  verifyBearerRequestAsync,
  verifySecurityPinHash,
  verifyStepUpRequestAsync,
} from '@/lib/server/auth';
import { callAppsScript } from '@/lib/server/gasClient';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!(await verifyBearerRequestAsync(req))) {
    return NextResponse.json(
      { ok: false, error: 'Unauthorized: Valid session required.' },
      { status: 401 },
    );
  }

  let body: {
    action?: unknown;
    password?: unknown;
    currentPin?: unknown;
    newPin?: unknown;
    exportKind?: unknown;
  } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON body.' }, { status: 400 });
  }

  const action = typeof body.action === 'string' ? body.action.trim() : '';

  if (action === 'setPin' || action === 'removePin') {
    const password = typeof body.password === 'string' ? body.password : '';
    const currentPin = typeof body.currentPin === 'string' ? body.currentPin.trim() : '';
    const newPin = typeof body.newPin === 'string' ? body.newPin.trim() : '';

    if (!verifyAdminPassword(password)) {
      void logSecurityEvent({
        event_type: 'pin_change_failed',
        ip_address: ip,
        target: 'security_pin',
        status: 'failed',
        details: 'Incorrect administrator password while attempting to update security PIN.',
      });
      return NextResponse.json({ ok: false, error: 'Incorrect administrator password.' }, { status: 403 });
    }

    const sec = await syncSecurityStateFromGas(true);
    if (sec.hasPin && !verifySecurityPinHash(currentPin, sec.securityPinHash)) {
      void logSecurityEvent({
        event_type: 'pin_change_failed',
        ip_address: ip,
        target: 'security_pin',
        status: 'failed',
        details: 'Incorrect current 6-digit PIN.',
      });
      return NextResponse.json({ ok: false, error: 'Incorrect current 6-digit PIN.' }, { status: 403 });
    }

    if (action === 'setPin') {
      if (!/^\d{6}$/.test(newPin)) {
        return NextResponse.json(
          { ok: false, error: 'New security PIN must be exactly 6 numeric digits.' },
          { status: 400 },
        );
      }
      const nextHash = hashSecurityPin(newPin);
      const saveRes = await callAppsScript('updateConfig', { security_pin_hash: nextHash });
      if (!saveRes.ok) {
        return NextResponse.json(
          { ok: false, error: saveRes.error || 'Failed to save PIN hash to Google Sheet.' },
          { status: 502 },
        );
      }
      updateCachedSecurityState({ securityPinHash: nextHash });
      void logSecurityEvent({
        event_type: 'pin_updated',
        ip_address: ip,
        target: 'security_pin',
        status: 'success',
        details: sec.hasPin ? '6-digit security PIN rotated.' : '6-digit security PIN enabled.',
      });
      return NextResponse.json({ ok: true, hasPin: true });
    }

    // removePin
    const clearRes = await callAppsScript('updateConfig', { security_pin_hash: '' });
    if (!clearRes.ok) {
      return NextResponse.json(
        { ok: false, error: clearRes.error || 'Failed to remove PIN from Google Sheet.' },
        { status: 502 },
      );
    }
    updateCachedSecurityState({ securityPinHash: '' });
    void logSecurityEvent({
      event_type: 'pin_removed',
      ip_address: ip,
      target: 'security_pin',
      status: 'warning',
      details: '6-digit security PIN disabled by administrator.',
    });
    return NextResponse.json({ ok: true, hasPin: false });
  }

  if (action === 'revokeAllSessions') {
    if (!(await verifyStepUpRequestAsync(req))) {
      return NextResponse.json(
        {
          ok: false,
          stepUpRequired: true,
          error: 'Step-up security verification required to revoke all active sessions.',
        },
        { status: 403 },
      );
    }

    const nextEpoch = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const saveRes = await callAppsScript('updateConfig', { session_epoch: nextEpoch });
    if (!saveRes.ok) {
      return NextResponse.json(
        { ok: false, error: saveRes.error || 'Failed to rotate session epoch.' },
        { status: 502 },
      );
    }
    updateCachedSecurityState({ sessionEpoch: nextEpoch });
    void logSecurityEvent({
      event_type: 'sessions_revoked_killswitch',
      ip_address: ip,
      target: 'all_sessions',
      status: 'warning',
      details: `All active admin & step-up tokens revoked via Kill-Switch (new epoch ${nextEpoch}).`,
    });
    return NextResponse.json({ ok: true, revoked: true });
  }

  if (action === 'authorizeExport') {
    if (!(await verifyStepUpRequestAsync(req))) {
      return NextResponse.json(
        {
          ok: false,
          stepUpRequired: true,
          error: 'Step-up security verification required before exporting backup data.',
        },
        { status: 403 },
      );
    }
    const kind = typeof body.exportKind === 'string' ? body.exportKind.slice(0, 60) : 'json_bundle';
    void logSecurityEvent({
      event_type: 'backup_exported',
      ip_address: ip,
      target: kind,
      status: 'info',
      details: `Full encrypted-session authorized export triggered (${kind}).`,
    });
    return NextResponse.json({ ok: true, authorized: true });
  }

  return NextResponse.json({ ok: false, error: 'Unsupported security action.' }, { status: 400 });
}
