import { NextRequest, NextResponse } from 'next/server';
import { verifyBearerRequestAsync } from '@/lib/server/auth';
import type { GoogleTaskItem, GoogleTaskListItem } from '@/types/lifeos';

export const dynamic = 'force-dynamic';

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
    const listsRes = await fetch('https://tasks.googleapis.com/tasks/v1/users/@me/lists?maxResults=20', {
      headers: { Authorization: `Bearer ${googleToken}` },
      cache: 'no-store',
    });

    if (listsRes.status === 401 || listsRes.status === 403) {
      return NextResponse.json(
        {
          ok: false,
          googleAuthExpired: listsRes.status === 401,
          error:
            listsRes.status === 401
              ? 'Google session expired. Please reconnect.'
              : 'Google Tasks permission denied.',
        },
        { status: listsRes.status },
      );
    }

    const listsData = (await listsRes.json()) as {
      items?: Array<{ id?: string; title?: string }>;
      error?: { message?: string };
    };
    if (!listsRes.ok) {
      return NextResponse.json(
        { ok: false, error: listsData.error?.message || 'Failed to load Google Task Lists.' },
        { status: 502 },
      );
    }

    const lists: GoogleTaskListItem[] = (listsData.items || [])
      .filter((l) => l.id)
      .map((l) => ({ id: l.id!, title: l.title || 'My Tasks' }));

    const requestedListId = req.nextUrl.searchParams.get('listId') || lists[0]?.id || '@default';
    const tasksRes = await fetch(
      `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(requestedListId)}/tasks?showCompleted=true&maxResults=100`,
      {
        headers: { Authorization: `Bearer ${googleToken}` },
        cache: 'no-store',
      },
    );

    const tasksData = (await tasksRes.json()) as {
      items?: Array<{
        id?: string;
        title?: string;
        notes?: string;
        due?: string;
        status?: string;
      }>;
    };

    const tasks: GoogleTaskItem[] = (tasksData.items || [])
      .filter((t) => t.id && t.title)
      .map((t) => ({
        id: t.id!,
        listId: requestedListId,
        title: t.title!,
        notes: t.notes || '',
        due: t.due ? t.due.slice(0, 10) : '',
        status: t.status || 'needsAction',
      }));

    return NextResponse.json({ ok: true, lists, activeListId: requestedListId, tasks });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Network error reaching Google Tasks API.' },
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

  let body: { listId?: string; title?: string; notes?: string; due?: string } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON body.' }, { status: 400 });
  }

  const title = String(body.title || '').trim();
  const listId = String(body.listId || '@default').trim();
  if (!title) {
    return NextResponse.json({ ok: false, error: 'Task title is required.' }, { status: 400 });
  }

  const payload: Record<string, string> = {
    title,
    notes: String(body.notes || '').slice(0, 1500),
  };
  if (body.due && /^\d{4}-\d{2}-\d{2}$/.test(body.due)) {
    payload.due = `${body.due}T00:00:00.000Z`;
  }

  try {
    const res = await fetch(
      `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${googleToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      },
    );
    const data = (await res.json()) as {
      id?: string;
      title?: string;
      status?: string;
      due?: string;
      error?: { message?: string };
    };

    if (!res.ok) {
      return NextResponse.json(
        {
          ok: false,
          googleAuthExpired: res.status === 401,
          error: data.error?.message || 'Failed to create Google Task.',
        },
        { status: res.status === 401 ? 401 : 502 },
      );
    }

    return NextResponse.json({
      ok: true,
      task: {
        id: data.id || '',
        listId,
        title: data.title || title,
        status: data.status || 'needsAction',
        due: data.due ? data.due.slice(0, 10) : '',
      },
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Network error creating Google Task.' },
      { status: 502 },
    );
  }
}

export async function PATCH(req: NextRequest) {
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

  let body: { listId?: string; taskId?: string; status?: string } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON body.' }, { status: 400 });
  }

  const listId = String(body.listId || '@default').trim();
  const taskId = String(body.taskId || '').trim();
  const status = body.status === 'completed' ? 'completed' : 'needsAction';
  if (!taskId) {
    return NextResponse.json({ ok: false, error: 'taskId is required.' }, { status: 400 });
  }

  try {
    const res = await fetch(
      `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(taskId)}`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${googleToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status }),
      },
    );
    const data = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) {
      return NextResponse.json(
        {
          ok: false,
          googleAuthExpired: res.status === 401,
          error: data.error?.message || 'Failed to update Google Task.',
        },
        { status: res.status === 401 ? 401 : 502 },
      );
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Network error updating Google Task.' },
      { status: 502 },
    );
  }
}
