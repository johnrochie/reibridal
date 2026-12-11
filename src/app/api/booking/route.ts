import { NextResponse } from 'next/server';
import { siteConfig } from '@/lib/config';
import { createBooking, validateBooking } from '@/lib/booking/service';
import {
  RateLimiter,
  clientIp,
  isSameOrigin,
  readJsonBody,
  turnstileRequired,
  verifyTurnstile,
} from '@/lib/booking/security';

export const dynamic = 'force-dynamic';

// Best-effort limits per server instance. They blunt casual abuse; the bot
// check (Turnstile) and the calendar itself are the real protections.
const perIp = new RateLimiter(10 * 60_000, 10); // 10 attempts / 10 min / visitor
const perEmail = new RateLimiter(24 * 60 * 60_000, 3); // 3 attempts / day / address
const overall = new RateLimiter(60 * 60_000, 60, 1); // 60 bookings / hour, whole site

const NO_STORE = { 'Cache-Control': 'no-store' };

function fail(status: number, code: string, message: string, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ ok: false, code, message, ...extra }, { status, headers: NO_STORE });
}

export async function POST(request: Request) {
  // 1. Only our own pages may post here.
  if (!isSameOrigin(request.headers, siteConfig.url)) {
    return fail(403, 'forbidden', 'This request was not allowed.');
  }

  // 2. Cheap limits before doing any work.
  const ip = clientIp(request.headers);
  if (perIp.limited(ip)) {
    return fail(429, 'rate_limited', 'Too many attempts. Please wait a few minutes and try again.');
  }

  // 3. A small JSON object, nothing else.
  const parsed = await readJsonBody(request);
  if (!parsed.ok) return fail(parsed.status, 'invalid', parsed.message);
  const body = parsed.value;

  // Honeypot: people never see this field, bots fill it. Answer like a
  // success so the bot moves on, but do nothing.
  if (typeof body.website === 'string' && body.website.trim() !== '') {
    return NextResponse.json({ ok: true, reference: 'REI-RECEIVED', startsAt: body.startsAt, emailSent: true }, { headers: NO_STORE });
  }

  // 4. Bot check, when configured.
  if (turnstileRequired() && !(await verifyTurnstile(body.turnstileToken, ip))) {
    return fail(400, 'bot_check', 'We could not confirm you are a person. Please refresh the page and try again.');
  }

  // 5. Validate and clean every field.
  const checked = validateBooking(body);
  if (!checked.ok) return fail(400, 'invalid', checked.message, { field: checked.field });

  // 6. Limits that need a valid address, and a site-wide circuit breaker so a
  //    flood can never turn the shop mailbox into a spam relay.
  if (perEmail.limited(checked.value.email)) {
    return fail(429, 'rate_limited', 'This email address has made several booking attempts today. Please email us instead.');
  }
  if (overall.limited('all')) {
    return fail(429, 'rate_limited', 'Online booking is very busy just now. Please try again later or email us.');
  }

  try {
    const result = await createBooking(checked.value);
    if (!result.ok) {
      const status = result.code === 'slot_unavailable' ? 409 : result.code === 'not_configured' ? 503 : 500;
      return NextResponse.json(result, { status, headers: NO_STORE });
    }
    return NextResponse.json(result, { headers: NO_STORE });
  } catch (err) {
    // Log server side only; the visitor never sees Microsoft's error text.
    console.error('Booking failed:', err);
    return fail(502, 'failed', 'We could not complete your booking. Please try again or email us.');
  }
}

// Anything other than POST is not part of the API.
export function GET() {
  return new NextResponse(null, { status: 405, headers: { Allow: 'POST' } });
}
