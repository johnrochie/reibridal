import { NextResponse } from 'next/server';
import { bookingMode, bookingTimeZone, getAvailability } from '@/lib/booking/service';
import { RateLimiter, clientIp } from '@/lib/booking/security';

export const dynamic = 'force-dynamic';

// Reading availability costs a Microsoft Graph call (cached briefly), so cap it.
const perIp = new RateLimiter(60_000, 30); // 30 reads / minute / visitor

export async function GET(request: Request) {
  if (perIp.limited(clientIp(request.headers))) {
    return NextResponse.json(
      { ok: false, message: 'Please wait a moment and try again.' },
      { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': '30' } }
    );
  }
  const mode = bookingMode();
  const headers = { 'Cache-Control': 'no-store' };
  if (mode === 'off') {
    return NextResponse.json({ ok: true, mode, timeZone: bookingTimeZone, days: [] }, { headers });
  }
  try {
    const days = await getAvailability();
    return NextResponse.json(
      { ok: true, mode, timeZone: bookingTimeZone, days: days.filter((d) => d.slots.length > 0) },
      { headers }
    );
  } catch (err) {
    console.error('Availability lookup failed:', err);
    return NextResponse.json(
      { ok: false, message: 'We could not load available times just now. Please try again shortly.' },
      { status: 502, headers }
    );
  }
}
