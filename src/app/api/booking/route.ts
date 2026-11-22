import { NextResponse } from 'next/server';
import { createBooking, validateBooking } from '@/lib/booking/service';

export const dynamic = 'force-dynamic';

// Best-effort limit per server instance: 5 attempts per IP every 10 minutes.
const attempts = new Map<string, number[]>();
const WINDOW_MS = 10 * 60_000;
const MAX_ATTEMPTS = 5;

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (attempts.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  attempts.set(ip, recent);
  if (attempts.size > 5000) attempts.clear();
  return recent.length > MAX_ATTEMPTS;
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, code: 'invalid', message: 'Invalid request.' }, { status: 400 });
  }

  // Honeypot: people never see this field, bots fill it.
  if (body.website) {
    return NextResponse.json({ ok: true, reference: 'REI-RECEIVED', startsAt: body.startsAt, emailSent: true });
  }

  const ip = (request.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';
  if (rateLimited(ip)) {
    return NextResponse.json(
      { ok: false, code: 'rate_limited', message: 'Too many attempts. Please wait a few minutes and try again.' },
      { status: 429 }
    );
  }

  const checked = validateBooking(body);
  if (!checked.ok) {
    return NextResponse.json({ ok: false, code: 'invalid', field: checked.field, message: checked.message }, { status: 400 });
  }

  try {
    const result = await createBooking(checked.value);
    if (!result.ok) {
      const status = result.code === 'slot_unavailable' ? 409 : result.code === 'not_configured' ? 503 : 500;
      return NextResponse.json(result, { status });
    }
    return NextResponse.json(result);
  } catch (err) {
    console.error('Booking failed:', err);
    return NextResponse.json(
      { ok: false, code: 'failed', message: 'We could not complete your booking. Please try again or email us.' },
      { status: 502 }
    );
  }
}
