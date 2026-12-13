#!/usr/bin/env tsx
import assert from 'node:assert/strict';
import { zonedTimeToUtc, ymdInZone, addDaysYmd, weekdayOfYmd, isYmd } from '../src/lib/booking/time';
import { availableSlots, candidateSlots, isOfferedSlot, overlaps, slotWindow } from '../src/lib/booking/slots';
import { bookingIcs, escapeHtml } from '../src/lib/booking/emails';
import { validateBooking } from '../src/lib/booking/service';

const TZ = 'Europe/Dublin';

// Winter (GMT) and summer (IST, UTC+1) both map correctly.
assert.equal(zonedTimeToUtc('2027-01-12', '10:00', TZ).toISOString(), '2027-01-12T10:00:00.000Z');
assert.equal(zonedTimeToUtc('2027-07-13', '10:00', TZ).toISOString(), '2027-07-13T09:00:00.000Z');
// Days the clocks change: 28 Mar 2027 forward, 31 Oct 2027 back.
assert.equal(zonedTimeToUtc('2027-03-28', '12:00', TZ).toISOString(), '2027-03-28T11:00:00.000Z');
assert.equal(zonedTimeToUtc('2027-10-31', '12:00', TZ).toISOString(), '2027-10-31T12:00:00.000Z');
assert.equal(ymdInZone(new Date('2027-07-13T23:30:00Z'), TZ), '2027-07-14');
assert.equal(addDaysYmd('2027-12-31', 1), '2028-01-01');
assert.equal(weekdayOfYmd('2027-01-12'), 2);
assert.equal(isYmd('2027-02-30'), false);
assert.equal(isYmd('2027-02-28'), true);

// Weekly pattern: Tuesday 12 Jan 2027 at 08:00 Dublin, 24h notice.
const now = new Date('2027-01-12T08:00:00Z');
const weekly = { 0: [], 1: [], 2: ['10:00', '14:00'], 3: ['10:00', '14:00'], 4: [], 5: [], 6: [] };
const opts = { now, days: 8, weekly, appointmentMinutes: 90, bufferMinutes: 30, minNoticeHours: 24 };
const days = candidateSlots(opts);
assert.equal(days.length, 8);
assert.deepEqual(days[0].slots, [], 'same-day slots are inside the notice period');
assert.deepEqual(
  days[1].slots.map((s) => s.time),
  ['10:00', '14:00'],
  'Wednesday slots at or after 24h notice are offered'
);
assert.equal(days[1].slots[0].startsAt, '2027-01-13T10:00:00.000Z');

// Busy calendar time removes overlapping slots, including the buffer.
const busy = [{ start: new Date('2027-01-13T11:45:00Z'), end: new Date('2027-01-13T12:30:00Z') }];
const avail = availableSlots(busy, opts);
assert.deepEqual(avail[1].slots.map((s) => s.time), ['14:00'], '10:00 + 90m + 30m buffer hits 11:45');
const allDay = [{ start: new Date('2027-01-19T00:00:00Z'), end: new Date('2027-01-20T00:00:00Z') }];
assert.deepEqual(availableSlots(allDay, opts)[7].slots, [], 'an all-day busy event closes the day');

assert.equal(overlaps(slotWindow('2027-01-13T10:00:00Z', opts), { start: new Date('2027-01-13T12:00:00Z'), end: new Date('2027-01-13T13:00:00Z') }), false, 'touching windows do not overlap');
assert.equal(isOfferedSlot('2027-01-13T10:00:00.000Z', opts), true);
assert.equal(isOfferedSlot('2027-01-13T10:30:00.000Z', opts), false, 'off-pattern times are refused');
assert.equal(isOfferedSlot('2027-01-12T10:00:00.000Z', opts), false, 'times inside the notice period are refused');

// Validation.
const good = { startsAt: '2027-01-13T10:00:00.000Z', name: 'Aoife Byrne', email: 'Aoife@Example.ie', phone: '+353 87 123 4567', weddingDate: '2027-09-04' };
const ok = validateBooking(good, now);
assert.ok(ok.ok);
if (ok.ok) assert.equal(ok.value.email, 'aoife@example.ie');
assert.equal(validateBooking({ ...good, phone: '12' }, now).ok, false);
// Guests and budget are no longer collected: stray values are ignored, not stored.
const extra = validateBooking({ ...good, guests: 9, budget: '€1m' }, now);
assert.ok(extra.ok);
if (extra.ok) assert.deepEqual(Object.keys(extra.value).sort(), ['email', 'name', 'notes', 'phone', 'startsAt', 'weddingDate']);
assert.equal(validateBooking({ ...good, weddingDate: '2026-01-01' }, now).ok, false);
assert.equal(validateBooking({ ...good, email: 'nope' }, now).ok, false);

// Email and calendar attachment safety.
assert.equal(escapeHtml('<b>"x"</b>'), '&lt;b&gt;&quot;x&quot;&lt;/b&gt;');
const ics = bookingIcs({
  startsAt: '2027-01-13T10:00:00.000Z',
  endsAt: '2027-01-13T11:30:00.000Z',
  name: 'A',
  email: 'a@b.ie',
  phone: '1234567',
  weddingDate: null,
  notes: null,
  reference: 'REI-TEST',
});
assert.match(ics, /DTSTART:20270113T100000Z\r\n/);
assert.match(ics, /DTEND:20270113T113000Z\r\n/);

console.log('booking-check: ok');
