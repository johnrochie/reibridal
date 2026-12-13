#!/usr/bin/env tsx
/**
 * Hardening checks for the booking system. Runs a fake Microsoft Graph in
 * memory, so nothing real is touched. Run with: npm run booking:check
 */
import assert from 'node:assert/strict';

// Fake Microsoft settings so the service runs in "calendar" mode against the fake Graph.
process.env.MS_TENANT_ID = 'tenant';
process.env.MS_CLIENT_ID = 'client';
process.env.MS_CLIENT_SECRET = 'secret';
process.env.MS_BOOKING_MAILBOX = 'info@reibridal.ie';

import { outranks, candidateSlots, overlaps, slotWindow } from '../src/lib/booking/slots';
import {
  RateLimiter,
  clientIp,
  cleanLine,
  cleanText,
  isSameOrigin,
  readJsonBody,
  verifyTurnstile,
} from '../src/lib/booking/security';
import { bookingSettings } from '../src/lib/booking/config';
import { bookingMode, createBooking, getAvailability, validateBooking, type BookingInput } from '../src/lib/booking/service';

async function main() {
// ── Pure helpers ────────────────────────────────────────────
const t = (iso: string | null) => (iso ? new Date(iso) : null);
assert.equal(outranks({ id: 'a', createdAt: t('2027-01-01T10:00:00Z') }, { id: 'b', createdAt: t('2027-01-01T10:00:01Z') }), true, 'earlier wins');
assert.equal(outranks({ id: 'b', createdAt: t('2027-01-01T10:00:01Z') }, { id: 'a', createdAt: t('2027-01-01T10:00:00Z') }), false);
assert.equal(outranks({ id: 'a', createdAt: t('2027-01-01T10:00:00Z') }, { id: 'b', createdAt: t('2027-01-01T10:00:00Z') }), true, 'tie: lower id wins');
assert.equal(outranks({ id: 'b', createdAt: t('2027-01-01T10:00:00Z') }, { id: 'a', createdAt: t('2027-01-01T10:00:00Z') }), false);
assert.equal(outranks({ id: 'a', createdAt: null }, { id: 'b', createdAt: t('2027-01-01T10:00:00Z') }), false, 'no timestamp loses to a timestamp');
assert.equal(outranks({ id: 'a', createdAt: null }, { id: 'b', createdAt: null }), true, 'both missing: id decides');
// Exactly one of any two distinct contenders outranks the other.
for (const [x, y] of [
  [{ id: 'a', createdAt: null }, { id: 'b', createdAt: null }],
  [{ id: 'a', createdAt: t('2027-01-01T10:00:00Z') }, { id: 'b', createdAt: t('2027-01-01T10:00:00Z') }],
  [{ id: 'a', createdAt: t('2027-01-01T10:00:00Z') }, { id: 'b', createdAt: null }],
] as const) {
  assert.notEqual(outranks(x, y), outranks(y, x));
}

const limiter = new RateLimiter(1000, 2, 3);
assert.equal(limiter.limited('k', 0), false);
assert.equal(limiter.limited('k', 1), false);
assert.equal(limiter.limited('k', 2), true, 'third attempt in the window is limited');
assert.equal(limiter.limited('k', 1500), false, 'window slides');
for (let i = 0; i < 10; i++) limiter.limited(`flood-${i}`, 2000);
assert.equal(limiter.limited('k2', 2000), false, 'bounded memory never throws or locks everyone out');

assert.equal(clientIp(new Headers({ 'x-vercel-forwarded-for': '1.2.3.4', 'x-forwarded-for': '9.9.9.9' })), '1.2.3.4');
assert.equal(clientIp(new Headers({ 'x-forwarded-for': '6.6.6.6, 5.5.5.5' })), '5.5.5.5', 'last hop, not the spoofable first');
assert.equal(clientIp(new Headers()), 'unknown');

const prod = { NODE_ENV: 'production', VERCEL_ENV: 'production' } as unknown as NodeJS.ProcessEnv;
assert.equal(isSameOrigin(new Headers({ origin: 'https://www.reibridal.ie' }), 'https://www.reibridal.ie', prod), true);
assert.equal(isSameOrigin(new Headers({ origin: 'https://reibridal.ie' }), 'https://www.reibridal.ie', prod), true);
assert.equal(isSameOrigin(new Headers({ origin: 'https://evil.example' }), 'https://www.reibridal.ie', prod), false);
assert.equal(isSameOrigin(new Headers({ origin: 'http://localhost:3000' }), 'https://www.reibridal.ie', prod), false, 'no localhost in production');
assert.equal(isSameOrigin(new Headers(), 'https://www.reibridal.ie', prod), false, 'missing Origin is refused');
assert.equal(isSameOrigin(new Headers({ origin: 'null' }), 'https://www.reibridal.ie', prod), false);

assert.equal(cleanLine('A\u0000b‮c\r\nd   e', 50), 'Abc d e');
assert.equal(cleanLine('x'.repeat(500), 10).length, 10);
assert.equal(cleanText('hi\r\n\r\n\r\n\r\n\r\nthere\u0007', 50), 'hi\n\n\nthere');

const post = (body: BodyInit, headers: Record<string, string> = { 'content-type': 'application/json' }) =>
  new Request('https://www.reibridal.ie/api/booking', { method: 'POST', body, headers });
assert.equal((await readJsonBody(post('{"a":1}'))).ok, true);
assert.equal((await readJsonBody(post('{"a":1}', { 'content-type': 'text/plain' }))).ok, false, 'must be JSON');
assert.equal((await readJsonBody(post('[1,2]'))).ok, false, 'arrays are refused');
assert.equal((await readJsonBody(post('not json'))).ok, false);
const big = await readJsonBody(post(JSON.stringify({ notes: 'x'.repeat(40_000) })));
assert.equal(big.ok, false);
if (!big.ok) assert.equal(big.status, 413);

const turnstileEnv = { TURNSTILE_SECRET_KEY: 's' } as unknown as NodeJS.ProcessEnv;
const cf = (success: boolean, ok = true) => (async () => ({ ok, json: async () => ({ success }) }) as Response) as unknown as typeof fetch;
assert.equal(await verifyTurnstile(undefined, '1.1.1.1', {} as NodeJS.ProcessEnv), true, 'skipped when not configured');
assert.equal(await verifyTurnstile('tok-0123456789', '1.1.1.1', turnstileEnv, cf(true)), true);
assert.equal(await verifyTurnstile('tok-0123456789', '1.1.1.1', turnstileEnv, cf(false)), false);
assert.equal(await verifyTurnstile('tok-0123456789', '1.1.1.1', turnstileEnv, cf(true, false)), false);
assert.equal(await verifyTurnstile(undefined, '1.1.1.1', turnstileEnv, cf(true)), false, 'missing token refused when configured');
assert.equal(
  await verifyTurnstile('tok-0123456789', '1.1.1.1', turnstileEnv, (async () => { throw new Error('down'); }) as unknown as typeof fetch),
  false,
  'fails closed when Cloudflare is unreachable'
);

// ── Validation after hardening ──────────────────────────────
const now = new Date('2027-01-12T08:00:00Z');
const good = { startsAt: '2027-01-13T10:00:00.000Z', name: 'Aoife Byrne', email: 'aoife@example.ie', phone: '+353 87 123 4567' };
assert.equal(validateBooking(good, now).ok, true);
assert.equal(validateBooking({ ...good, email: 'a@b' }, now).ok, false, 'needs a real domain');
assert.equal(validateBooking({ ...good, email: 'a..b@example.ie' }, now).ok, false);
assert.equal(validateBooking({ ...good, email: 'a b@example.ie' }, now).ok, false);
assert.equal(validateBooking({ ...good, phone: 'abcdefghij' }, now).ok, false, 'letters are not a phone number');
assert.equal(validateBooking({ ...good, phone: '1'.repeat(20) }, now).ok, false);
const dirty = validateBooking({ ...good, name: 'Aoife‮\u0000 Byrne', notes: 'a\u0007b' }, now);
assert.ok(dirty.ok);
if (dirty.ok) {
  assert.equal(dirty.value.name, 'Aoife Byrne');
  assert.equal(dirty.value.notes, 'ab');
}

// ── A fake Microsoft Graph ──────────────────────────────────
interface FakeEvent { id: string; start: string; end: string; transactionId?: string; createdDateTime: string }
const store = {
  events: [] as FakeEvent[],
  mails: 0,
  creates: 0,
  throttleNext: 0,
  sendMailFails: false,
  onCreate: null as null | ((e: FakeEvent) => void),
  clock: 1_800_000_000_000,
};
let seq = 0;
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

globalThis.fetch = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
  const url = String(input);
  const method = (init.method ?? 'GET').toUpperCase();
  if (url.includes('login.microsoftonline.com')) return json({ access_token: 'tok', expires_in: 3600 });
  if (store.throttleNext > 0 && url.includes('/calendarView')) {
    store.throttleNext--;
    return json({ error: { code: 'TooManyRequests' } }, 429, { 'retry-after': '0' });
  }
  if (method === 'GET' && url.includes('/calendarView')) {
    const q = new URL(url).searchParams;
    const s = new Date(q.get('startDateTime')!).getTime();
    const e = new Date(q.get('endDateTime')!).getTime();
    const value = store.events
      .filter((ev) => new Date(ev.start).getTime() < e && new Date(ev.end).getTime() > s)
      .map((ev) => ({ id: ev.id, start: { dateTime: ev.start }, end: { dateTime: ev.end }, createdDateTime: ev.createdDateTime }));
    return json({ value });
  }
  if (method === 'POST' && url.endsWith('/events')) {
    const body = JSON.parse(String(init.body));
    const existing = store.events.find((ev) => ev.transactionId && ev.transactionId === body.transactionId);
    if (existing) return json({ id: existing.id });
    store.creates++;
    const ev: FakeEvent = {
      id: `evt-${++seq}`,
      start: body.start.dateTime,
      end: body.end.dateTime,
      transactionId: body.transactionId,
      createdDateTime: new Date(store.clock++).toISOString(),
    };
    store.events.push(ev);
    store.onCreate?.(ev);
    return json({ id: ev.id }, 201);
  }
  if (method === 'DELETE' && url.includes('/events/')) {
    const id = decodeURIComponent(url.split('/events/')[1]);
    store.events = store.events.filter((ev) => ev.id !== id);
    return new Response(null, { status: 204 });
  }
  if (method === 'POST' && url.endsWith('/sendMail')) {
    if (store.sendMailFails) return json({ error: { code: 'ErrorSendAsDenied' } }, 403);
    store.mails++;
    return new Response(null, { status: 202 });
  }
  return json({ error: { code: 'NotFound' } }, 404);
}) as typeof fetch;

const reset = () => {
  store.events = [];
  store.mails = 0;
  store.creates = 0;
  store.throttleNext = 0;
  store.sendMailFails = false;
  store.onCreate = null;
};
const slots = candidateSlots().flatMap((d) => d.slots);
assert.ok(slots.length >= 6, 'the weekly pattern offers slots');
const person = (n: number, slot = slots[0]): BookingInput => ({
  startsAt: slot.startsAt,
  name: `Bride ${n}`,
  email: `bride${n}@example.ie`,
  phone: '0871234567',
  weddingDate: null,
  notes: null,
});

// The agreed schedule: Tuesday to Saturday, a 90-minute appointment plus 30 minutes to reset, starting 10, 12, 2 and 4 (4pm is the last start).
const allDays = candidateSlots();
const inShopTime = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Dublin', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
for (const day of allDays) {
  const weekday = new Date(`${day.date}T12:00:00Z`).getUTCDay();
  if (weekday === 0 || weekday === 1) assert.equal(day.slots.length, 0, `${day.date} (Sun/Mon) has no slots`);
  for (const slot of day.slots) {
    assert.ok(['10:00', '12:00', '14:00', '16:00'].includes(slot.time), `${day.date} ${slot.time} is an agreed start time`);
    assert.equal(inShopTime(slot.startsAt), slot.time);
  }
}
const fullDays = allDays.filter((d) => d.slots.length === 4);
assert.ok(fullDays.length > 30, 'Tuesday to Saturday offer four slots a day');
assert.ok(allDays.every((d) => d.slots.every((s) => s.time <= '16:00')), '4pm is the last start');
assert.ok(allDays.some((d) => new Date(`${d.date}T12:00:00Z`).getUTCDay() === 6 && d.slots.length === 4), 'Saturday uses the same four slots');

// 90-minute appointments with a 30-minute reset fill each 2-hour start without colliding with the next.
const sample = fullDays[0].slots;
assert.equal(slotWindow(sample[0].startsAt).end.toISOString(), new Date(new Date(sample[0].startsAt).getTime() + 2 * 3600_000).toISOString());
assert.equal(overlaps(slotWindow(sample[0].startsAt), slotWindow(sample[1].startsAt)), false, 'adjacent slots do not collide');
assert.equal(overlaps(slotWindow(sample[0].startsAt), slotWindow(sample[0].startsAt)), true);

assert.equal(bookingMode(), 'calendar');

// Availability reflects the calendar and recovers from throttling.
reset();
store.throttleNext = 2;
const days = await getAvailability();
assert.ok(days.some((d) => d.slots.length > 0), 'availability loads after two 429 responses');

// Two brides, same slot, same instant: exactly one wins.
reset();
const [r1, r2] = await Promise.all([createBooking(person(1, slots[1])), createBooking(person(2, slots[1]))]);
assert.equal([r1, r2].filter((r) => r.ok).length, 1, 'exactly one of two simultaneous bookings succeeds');
assert.equal(store.events.length, 1);
assert.equal(store.mails, 2, 'shop and bride emailed once, for the winner only');

// The same bride double-clicking: both get the same confirmation, one event, one pair of emails.
reset();
const [d1, d2] = await Promise.all([createBooking(person(3, slots[2])), createBooking(person(3, slots[2]))]);
assert.ok(d1.ok && d2.ok);
if (d1.ok && d2.ok) assert.equal(d1.reference, d2.reference);
assert.equal(store.events.length, 1);
assert.equal(store.mails, 2);
const later = await createBooking(person(3, slots[2]));
assert.ok(later.ok, 'a retry shortly after still gets the bride her own confirmation');
assert.equal(store.events.length, 1);

// A booking already in the calendar blocks the slot.
const taken = await createBooking(person(4, slots[2]));
assert.equal(taken.ok, false);
if (!taken.ok) assert.equal(taken.code, 'slot_unavailable');

// Cross-instance race: a rival event appears between our check and our write,
// created EARLIER than ours. We must lose and remove our event.
reset();
store.onCreate = (ours) => {
  store.onCreate = null;
  store.events.push({
    id: 'rival-earlier',
    start: ours.start,
    end: ours.end,
    createdDateTime: new Date(new Date(ours.createdDateTime).getTime() - 1000).toISOString(),
  });
};
const lost = await createBooking(person(5, slots[3]));
assert.equal(lost.ok, false, 'an earlier rival keeps the slot');
assert.deepEqual(store.events.map((e) => e.id), ['rival-earlier'], 'our losing event was removed');
assert.equal(store.mails, 0, 'a lost booking sends no emails');

// ...and when the rival is LATER than ours, we keep the slot.
reset();
store.onCreate = (ours) => {
  store.onCreate = null;
  store.events.push({
    id: 'rival-later',
    start: ours.start,
    end: ours.end,
    createdDateTime: new Date(new Date(ours.createdDateTime).getTime() + 1000).toISOString(),
  });
};
const won = await createBooking(person(6, slots[4]));
assert.equal(won.ok, true, 'a later rival does not take the slot from us');

// Emails failing never loses a booking, but the bride is told.
reset();
store.sendMailFails = true;
const noMail = await createBooking(person(7, slots[5]));
assert.ok(noMail.ok);
if (noMail.ok) assert.equal(noMail.emailSent, false);
assert.equal(store.events.length, 1);

console.log('booking-security-check: ok');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

// Agreed rules: 48 hours' notice, 60 days ahead, 90-minute appointments.
assert.equal(bookingSettings.minNoticeHours, 48);
assert.equal(bookingSettings.horizonDays, 60);
assert.equal(bookingSettings.appointmentMinutes, 90);
assert.equal(bookingSettings.bufferMinutes, 30);
assert.ok(candidateSlots().length <= 60, 'no slots are offered beyond 60 days');
assert.ok(
  candidateSlots().every((d) => d.slots.every((s) => new Date(s.startsAt).getTime() >= Date.now() + 48 * 3600_000)),
  'no slot is offered inside the 48-hour notice period'
);
