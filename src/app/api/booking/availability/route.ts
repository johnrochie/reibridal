import { NextResponse } from 'next/server';
import { bookingMode, bookingTimeZone, getAvailability } from '@/lib/booking/service';

export const dynamic = 'force-dynamic';

export async function GET() {
  const mode = bookingMode();
  if (mode === 'off') {
    return NextResponse.json({ ok: true, mode, timeZone: bookingTimeZone, days: [] });
  }
  try {
    const days = await getAvailability();
    return NextResponse.json(
      { ok: true, mode, timeZone: bookingTimeZone, days: days.filter((d) => d.slots.length > 0) },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('Availability lookup failed:', err);
    return NextResponse.json(
      { ok: false, message: 'We could not load available times just now. Please try again shortly.' },
      { status: 502 }
    );
  }
}
