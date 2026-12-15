import { NextRequest, NextResponse } from 'next/server';
import { verifyBearerRequestAsync } from '@/lib/server/auth';
import type { ContactRecord } from '@/types/lifeos';

export const dynamic = 'force-dynamic';

interface PeopleApiConnection {
  resourceName?: string;
  names?: Array<{ displayName?: string }>;
  emailAddresses?: Array<{ value?: string }>;
  phoneNumbers?: Array<{ value?: string }>;
  organizations?: Array<{ name?: string; title?: string }>;
  photos?: Array<{ url?: string }>;
  biographies?: Array<{ value?: string }>;
}

export async function GET(req: NextRequest) {
  if (!(await verifyBearerRequestAsync(req))) {
    return NextResponse.json({ ok: false, error: 'Unauthorized admin session.' }, { status: 401 });
  }

  const googleToken = (req.headers.get('x-google-token') || '').trim();
  if (!googleToken) {
    return NextResponse.json(
      { ok: false, googleAuthRequired: true, error: 'Missing Google access token.' },
      { status: 401 },
    );
  }

  try {
    const url =
      'https://people.googleapis.com/v1/people/me/connections' +
      '?personFields=names,emailAddresses,phoneNumbers,organizations,photos,biographies' +
      '&pageSize=250&sortOrder=FIRST_NAME_ASCENDING';

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${googleToken}` },
      cache: 'no-store',
    });

    if (res.status === 401 || res.status === 403) {
      return NextResponse.json(
        {
          ok: false,
          googleAuthExpired: res.status === 401,
          error:
            res.status === 401
              ? 'Google session expired. Please reconnect.'
              : 'Google Contacts permission denied. Re-sign in and grant Contacts access.',
        },
        { status: res.status },
      );
    }

    const data = (await res.json()) as {
      connections?: PeopleApiConnection[];
      error?: { message?: string };
    };

    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: data.error?.message || 'Failed to load Google Contacts.' },
        { status: 502 },
      );
    }

    const contacts: ContactRecord[] = (data.connections || [])
      .map((c, idx): ContactRecord | null => {
        const name = c.names?.[0]?.displayName || c.emailAddresses?.[0]?.value || '';
        if (!name) return null;
        const resourceName = c.resourceName || `google_${idx}`;
        const safeId = `gc_${resourceName.replace(/[^a-zA-Z0-9]/g, '_').slice(-24)}`;
        return {
          id: safeId,
          google_resource_name: resourceName,
          full_name: name,
          email: c.emailAddresses?.[0]?.value || '',
          phone: c.phoneNumbers?.[0]?.value || '',
          organization: c.organizations?.[0]?.name || '',
          role: c.organizations?.[0]?.title || '',
          photo_url: c.photos?.[0]?.url || '',
          notes: (c.biographies?.[0]?.value || '').slice(0, 300),
          source: 'google',
        };
      })
      .filter((x): x is ContactRecord => x !== null);

    return NextResponse.json({ ok: true, contacts });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Network error reaching Google People API.' },
      { status: 502 },
    );
  }
}
