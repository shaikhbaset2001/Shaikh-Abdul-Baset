import { NextRequest, NextResponse } from 'next/server';
import { verifyBearerRequestAsync } from '@/lib/server/auth';
import type { GoogleCalendarEvent } from '@/types/lifeos';

export const dynamic = 'force-dynamic';

interface RawCalendarEvent {
  id?: string;
  summary?: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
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
    const now = new Date();
    const timeMin = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
    const timeMax = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const url =
      'https://www.googleapis.com/calendar/v3/calendars/primary/events' +
      `?singleEvents=true&orderBy=startTime&maxResults=40&timeMin=${encodeURIComponent(timeMin)}&timeMax=${encodeURIComponent(timeMax)}`;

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
              : 'Google Calendar permission denied.',
        },
        { status: res.status },
      );
    }

    const data = (await res.json()) as {
      items?: RawCalendarEvent[];
      error?: { message?: string };
    };
    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: data.error?.message || 'Failed to fetch Calendar events.' },
        { status: 502 },
      );
    }

    const events: GoogleCalendarEvent[] = (data.items || []).map((ev) => ({
      id: ev.id || '',
      summary: ev.summary || '(Untitled Event)',
      description: ev.description || '',
      location: ev.location || '',
      htmlLink: ev.htmlLink || '',
      start: ev.start?.dateTime || ev.start?.date || '',
      end: ev.end?.dateTime || ev.end?.date || '',
    }));

    return NextResponse.json({ ok: true, events });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Network error reaching Google Calendar API.' },
      { status: 502 },
    );
  }
}

export async function POST(req: NextRequest) {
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

  let body: {
    summary?: string;
    description?: string;
    date?: string;
    startTime?: string;
    endTime?: string;
  } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON body.' }, { status: 400 });
  }

  const summary = String(body.summary || '').trim();
  const date = String(body.date || '').trim();
  if (!summary || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json(
      { ok: false, error: 'Valid summary and YYYY-MM-DD date are required.' },
      { status: 400 },
    );
  }

  const startTime = body.startTime && /^\d{2}:\d{2}$/.test(body.startTime) ? body.startTime : '';
  const endTime = body.endTime && /^\d{2}:\d{2}$/.test(body.endTime) ? body.endTime : '';

  const eventPayload = startTime
    ? {
        summary,
        description: String(body.description || '').slice(0, 1500),
        start: { dateTime: `${date}T${startTime}:00`, timeZone: 'Asia/Dhaka' },
        end: { dateTime: `${date}T${endTime || startTime}:00`, timeZone: 'Asia/Dhaka' },
      }
    : {
        summary,
        description: String(body.description || '').slice(0, 1500),
        start: { date },
        end: { date },
      };

  try {
    const res = await fetch(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${googleToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(eventPayload),
      },
    );

    const data = (await res.json()) as RawCalendarEvent & { error?: { message?: string } };
    if (!res.ok) {
      return NextResponse.json(
        {
          ok: false,
          googleAuthExpired: res.status === 401,
          error: data.error?.message || 'Failed to create calendar event.',
        },
        { status: res.status === 401 ? 401 : 502 },
      );
    }

    return NextResponse.json({
      ok: true,
      event: {
        id: data.id || '',
        summary: data.summary || summary,
        start: data.start?.dateTime || data.start?.date || date,
        end: data.end?.dateTime || data.end?.date || date,
        htmlLink: data.htmlLink || '',
      },
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Network error creating Google Calendar event.' },
      { status: 502 },
    );
  }
}
