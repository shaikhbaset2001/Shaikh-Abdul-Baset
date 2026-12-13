import { NextRequest, NextResponse } from 'next/server';
import {
  isEnvPasswordConfigured,
  syncSecurityStateFromGas,
  verifyBearerRequestAsync,
  verifyStepUpRequestAsync,
} from '@/lib/server/auth';
import { getGasConfigStatus } from '@/lib/server/gasClient';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const authenticated = await verifyBearerRequestAsync(req);
  const gas = getGasConfigStatus();
  let hasPin = false;
  let stepUpUnlocked = false;

  if (authenticated) {
    const sec = await syncSecurityStateFromGas();
    hasPin = sec.hasPin;
    stepUpUnlocked = await verifyStepUpRequestAsync(req);
  }

  return NextResponse.json({
    ok: true,
    authenticated,
    envPasswordConfigured: isEnvPasswordConfigured(),
    gasConfigured: authenticated ? gas.configured : undefined,
    missingEnv: authenticated ? gas.missing : undefined,
    hasPin: authenticated ? hasPin : undefined,
    stepUpUnlocked: authenticated ? stepUpUnlocked : undefined,
  });
}
