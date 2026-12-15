import { NextRequest, NextResponse } from 'next/server';
import { verifyBearerRequestAsync } from '@/lib/server/auth';
import type { GooglePhotoItem } from '@/types/lifeos';

export const dynamic = 'force-dynamic';

async function fetchDriveImages(googleToken: string, spaces: string, queryText: string) {
  const safeSearch = queryText.replace(/'/g, "\\'").trim();
  const qParts = ["mimeType contains 'image/'", 'trashed = false'];
  if (safeSearch) {
    qParts.push(`name contains '${safeSearch}'`);
  }
  const params = new URLSearchParams({
    q: qParts.join(' and '),
    spaces,
    fields: 'files(id,name,mimeType,thumbnailLink,webViewLink,webContentLink,createdTime,size)',
    pageSize: '48',
    orderBy: 'createdTime desc',
  });

  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${googleToken}` },
    cache: 'no-store',
  });
  return res;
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

  const q = req.nextUrl.searchParams.get('q') || '';

  try {
    let res = await fetchDriveImages(googleToken, 'drive,photos', q);
    if (res.status === 400 || res.status === 403) {
      // Fallback gracefully to drive space if photos space is unavailable on this account
      res = await fetchDriveImages(googleToken, 'drive', q);
    }

    if (res.status === 401 || res.status === 403) {
      return NextResponse.json(
        {
          ok: false,
          googleAuthExpired: res.status === 401,
          error:
            res.status === 401
              ? 'Google session expired. Please reconnect.'
              : 'Google Drive/Photos permission denied.',
        },
        { status: res.status },
      );
    }

    const data = (await res.json()) as {
      files?: GooglePhotoItem[];
      error?: { message?: string };
    };

    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: data.error?.message || 'Failed to load Drive photos.' },
        { status: 502 },
      );
    }

    const photos: GooglePhotoItem[] = (data.files || []).map((f) => ({
      id: f.id,
      name: f.name,
      mimeType: f.mimeType,
      thumbnailLink: f.thumbnailLink || '',
      webViewLink: f.webViewLink || `https://drive.google.com/file/d/${f.id}/view`,
      webContentLink: f.webContentLink || '',
      createdTime: f.createdTime || '',
      size: f.size || '',
    }));

    return NextResponse.json({ ok: true, photos });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Network error reaching Google Drive Photos API.' },
      { status: 502 },
    );
  }
}
