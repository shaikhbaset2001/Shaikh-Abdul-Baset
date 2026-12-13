import { NextRequest, NextResponse } from 'next/server';
import {
  checkLoginRateLimit,
  clearFailedLogins,
  getClientIp,
  isEnvPasswordConfigured,
  issueSessionToken,
  logSecurityEvent,
  recordFailedLogin,
  syncSecurityStateFromGas,
  verifyAdminPassword,
} from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rateCheck = checkLoginRateLimit(ip);
  if (!rateCheck.allowed) {
    void logSecurityEvent({
      event_type: 'login_locked',
      ip_address: ip,
      target: 'admin_session',
      status: 'locked',
      details: `Blocked login attempt while IP is rate-limited (${rateCheck.retryAfterSec}s left).`,
    });
    return NextResponse.json(
      {
        ok: false,
        locked: true,
        retryAfterSec: rateCheck.retryAfterSec,
        error: `Too many failed attempts. Try again in ${Math.ceil(rateCheck.retryAfterSec / 60)} minutes.`,
      },
      {
        status: 429,
        headers: { 'Retry-After': String(rateCheck.retryAfterSec) },
      },
    );
  }

  if (!isEnvPasswordConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Administrator authentication is not configured on the server.',
      },
      { status: 503 },
    );
  }

  let body: { password?: unknown } = {};
  try {
    body = (await req.json()) as { password?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request.' }, { status: 400 });
  }

  const password = typeof body.password === 'string' ? body.password : '';
  if (!verifyAdminPassword(password)) {
    const failState = recordFailedLogin(ip);
    void logSecurityEvent({
      event_type: failState.locked ? 'login_locked' : 'login_failed',
      ip_address: ip,
      target: 'admin_session',
      status: failState.locked ? 'locked' : 'failed',
      details: failState.locked
        ? 'Account locked for 15 minutes after 5 consecutive failed login attempts.'
        : `Invalid administrator password attempt (${failState.remaining} attempts remaining).`,
    });

    if (failState.locked) {
      return NextResponse.json(
        {
          ok: false,
          locked: true,
          retryAfterSec: failState.retryAfterSec,
          error: 'Account temporarily locked for 15 minutes due to multiple failed attempts.',
        },
        { status: 429 },
      );
    }
    return NextResponse.json(
      { ok: false, remainingAttempts: failState.remaining, error: 'Invalid credentials.' },
      { status: 401 },
    );
  }

  clearFailedLogins(ip);
  const sec = await syncSecurityStateFromGas(true);
  const session = issueSessionToken(sec.sessionEpoch);

  void logSecurityEvent({
    event_type: 'login_success',
    ip_address: ip,
    target: 'admin_session',
    status: 'success',
    details: `Admin authenticated (epoch ${sec.sessionEpoch}).`,
  });

  return NextResponse.json({
    ok: true,
    token: session.token,
    expiresAt: session.expiresAt,
    hasPin: sec.hasPin,
  });
}
