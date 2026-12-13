import { NextRequest, NextResponse } from 'next/server';
import {
  checkStepUpRateLimit,
  clearFailedStepUp,
  getClientIp,
  issueStepUpToken,
  logSecurityEvent,
  recordFailedStepUp,
  syncSecurityStateFromGas,
  verifyAdminPassword,
  verifyBearerRequestAsync,
  verifySecurityPinHash,
} from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!(await verifyBearerRequestAsync(req))) {
    return NextResponse.json(
      { ok: false, error: 'Unauthorized: Valid session required.' },
      { status: 401 },
    );
  }

  const rateCheck = checkStepUpRateLimit(ip);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        ok: false,
        locked: true,
        retryAfterSec: rateCheck.retryAfterSec,
        error: `Security verification locked for ${Math.ceil(rateCheck.retryAfterSec / 60)} minutes due to multiple failed attempts.`,
      },
      { status: 429, headers: { 'Retry-After': String(rateCheck.retryAfterSec) } },
    );
  }

  let body: { password?: unknown; pin?: unknown; actionLabel?: unknown } = {};
  try {
    body = (await req.json()) as { password?: unknown; pin?: unknown; actionLabel?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON body.' }, { status: 400 });
  }

  const password = typeof body.password === 'string' ? body.password : '';
  const pin = typeof body.pin === 'string' ? body.pin.trim() : '';
  const actionLabel = typeof body.actionLabel === 'string' ? body.actionLabel.slice(0, 100) : 'critical_action';

  const sec = await syncSecurityStateFromGas(true);
  const passwordValid = verifyAdminPassword(password);
  const pinValid = sec.hasPin ? verifySecurityPinHash(pin, sec.securityPinHash) : true;

  if (!passwordValid || !pinValid) {
    const failState = recordFailedStepUp(ip);
    const reason = !passwordValid ? 'Invalid admin password' : 'Invalid 6-digit security PIN';

    void logSecurityEvent({
      event_type: failState.locked ? 'step_up_locked' : 'step_up_failed',
      ip_address: ip,
      target: actionLabel,
      status: failState.locked ? 'locked' : 'failed',
      details: `${reason} during step-up check (${failState.remaining} attempts left).`,
    });

    if (failState.locked) {
      return NextResponse.json(
        {
          ok: false,
          locked: true,
          retryAfterSec: failState.retryAfterSec,
          error: 'Security verification temporarily locked for 15 minutes.',
        },
        { status: 429 },
      );
    }

    return NextResponse.json(
      {
        ok: false,
        remainingAttempts: failState.remaining,
        error: !passwordValid
          ? 'Incorrect administrator password.'
          : 'Incorrect 6-digit security PIN.',
      },
      { status: 403 },
    );
  }

  clearFailedStepUp(ip);
  const issued = issueStepUpToken(sec.sessionEpoch);

  void logSecurityEvent({
    event_type: 'step_up_verified',
    ip_address: ip,
    target: actionLabel,
    status: 'success',
    details: `5-minute step-up authorization granted (PIN checked: ${sec.hasPin ? 'yes' : 'no'}).`,
  });

  return NextResponse.json({
    ok: true,
    stepUpToken: issued.stepUpToken,
    expiresAt: issued.expiresAt,
  });
}
