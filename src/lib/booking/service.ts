import { createHash } from 'node:crypto';
import { siteConfig } from '@/lib/config';
import { BOOKING_TIMEZONE, BUDGET_BANDS, bookingSettings } from './config';
import {
  bookingIcs,
  brideConfirmation,
  eventHtml,
  shopAddress,
  shopNotification,
  type BookingDetails,
} from './emails';
import { createEvent, deleteEvent, graphConfig, listBusy, sendMail, type GraphConfig } from './graph';
import { availableSlots, candidateSlots, isOfferedSlot, outranks, overlaps, slotWindow, type BusyInterval, type DayAvailability } from './slots';
import { cleanLine, cleanText } from './security';
import { isYmd } from './time';

/**
 * - "calendar": live Microsoft 365 calendar (MS_* variables set).
 * - "demo": fake availability, nothing written or emailed (BOOKING_DEMO=true).
 *   For previews and local work only.
 * - "off": not set up; the page offers email and the contact form instead.
 */
export type BookingMode = 'calendar' | 'demo' | 'off';

export function bookingMode(): BookingMode {
  if (graphConfig()) return 'calendar';
  // Demo mode invents availability, so it must never run on the live site: a
  // forgotten BOOKING_DEMO=true would show brides fake times and drop their bookings.
  const live = process.env.VERCEL_ENV === 'production';
  if (process.env.BOOKING_DEMO === 'true' && !live) return 'demo';
  return 'off';
}

// ── Demo mode ───────────────────────────────────────────────
const demoBooked: BusyInterval[] = [];

function demoBusy(): BusyInterval[] {
  // Mark roughly one slot in three as taken so the picker looks realistic.
  const busy: BusyInterval[] = [];
  for (const day of candidateSlots()) {
    for (const slot of day.slots) {
      const h = createHash('sha1').update(slot.startsAt).digest()[0];
      if (h % 3 === 0) busy.push(slotWindow(slot.startsAt));
    }
  }
  return [...busy, ...demoBooked];
}

// ── Availability ────────────────────────────────────────────
function horizon(): { start: Date; end: Date } {
  const days = candidateSlots();
  const start = new Date();
  const lastDay = days[days.length - 1]?.date ?? new Date().toISOString().slice(0, 10);
  const end = new Date(`${lastDay}T23:59:59Z`);
  end.setUTCDate(end.getUTCDate() + 1);
  return { start, end };
}

// The picker polls this; a short cache keeps Graph traffic (and throttling) down.
// Booking itself always re-checks the live calendar, so a stale cache can only
// show a slot that then fails politely with "just booked".
const AVAILABILITY_TTL_MS = 20_000;
let busyCache: { at: number; busy: BusyInterval[] } | null = null;
let busyInFlight: Promise<BusyInterval[]> | null = null;

function invalidateAvailability() {
  busyCache = null;
}

async function cachedBusy(config: GraphConfig): Promise<BusyInterval[]> {
  if (busyCache && Date.now() - busyCache.at < AVAILABILITY_TTL_MS) return busyCache.busy;
  busyInFlight ??= (async () => {
    const { start, end } = horizon();
    const busy = await listBusy(config, start, end);
    busyCache = { at: Date.now(), busy };
    return busy;
  })().finally(() => {
    busyInFlight = null;
  });
  return busyInFlight;
}

export async function getAvailability(): Promise<DayAvailability[]> {
  const mode = bookingMode();
  if (mode === 'off') return [];
  if (mode === 'demo') return availableSlots(demoBusy());
  return availableSlots(await cachedBusy(graphConfig() as GraphConfig));
}

// ── Validation ──────────────────────────────────────────────
export interface BookingInput {
  startsAt: string;
  name: string;
  email: string;
  phone: string;
  weddingDate: string | null;
  guests: number;
  budget: string | null;
  notes: string | null;
}

export type ValidationResult = { ok: true; value: BookingInput } | { ok: false; field: string; message: string };


export function validateBooking(body: Record<string, unknown>, now = new Date()): ValidationResult {
  const startsAt = typeof body.startsAt === 'string' ? body.startsAt : '';
  if (!startsAt || Number.isNaN(Date.parse(startsAt))) {
    return { ok: false, field: 'startsAt', message: 'Please choose a time.' };
  }
  const name = cleanLine(body.name, 120);
  if (name.length < 2) return { ok: false, field: 'name', message: 'Please enter your name.' };
  const email = cleanLine(body.email, 254).toLowerCase();
  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(email) || email.includes('..')) {
    return { ok: false, field: 'email', message: 'Please enter a valid email address.' };
  }
  const phone = cleanLine(body.phone, 40);
  if (!/^[+\d][\d\s().+-]*$/.test(phone) || phone.replace(/\D/g, '').length < 7 || phone.replace(/\D/g, '').length > 15) {
    return { ok: false, field: 'phone', message: 'Please enter a phone number we can reach you on.' };
  }
  let weddingDate: string | null = null;
  if (body.weddingDate) {
    if (!isYmd(body.weddingDate)) return { ok: false, field: 'weddingDate', message: 'Please check the wedding date.' };
    if (body.weddingDate < now.toISOString().slice(0, 10)) {
      return { ok: false, field: 'weddingDate', message: 'The wedding date is in the past.' };
    }
    weddingDate = body.weddingDate;
  }
  const guests = Number(body.guests ?? 0);
  if (!Number.isInteger(guests) || guests < 0 || guests > bookingSettings.maxGuests) {
    return { ok: false, field: 'guests', message: 'Please choose how many guests are coming.' };
  }
  let budget: string | null = null;
  if (body.budget) {
    if (!(BUDGET_BANDS as readonly string[]).includes(String(body.budget))) {
      return { ok: false, field: 'budget', message: 'Please choose a budget from the list.' };
    }
    budget = String(body.budget);
  }
  const notes = cleanText(body.notes, 1000) || null;
  return { ok: true, value: { startsAt: new Date(startsAt).toISOString(), name, email, phone, weddingDate, guests, budget, notes } };
}

// ── Booking ─────────────────────────────────────────────────
export type BookingResult =
  | { ok: true; reference: string; startsAt: string; endsAt: string; emailSent: boolean }
  | { ok: false; code: 'slot_unavailable' | 'not_configured' | 'failed'; message: string };

function referenceFor(input: BookingInput): string {
  const hash = createHash('sha256').update(`${input.startsAt}|${input.email}`).digest('hex');
  return `REI-${hash.slice(0, 8).toUpperCase()}`;
}

// ── Concurrency ─────────────────────────────────────────────
// Two requests for the same slot on this server instance run one after the
// other, so the second always sees the first one's calendar event. Requests on
// different instances are settled by the creation-time tiebreak in step 3.
const slotQueues = new Map<string, Promise<unknown>>();

async function withSlotLock<T>(key: string, task: () => Promise<T>): Promise<T> {
  const previous = slotQueues.get(key) ?? Promise.resolve();
  const run = previous.catch(() => undefined).then(task);
  const tail = run.catch(() => undefined);
  slotQueues.set(key, tail);
  try {
    return await run;
  } finally {
    if (slotQueues.get(key) === tail) slotQueues.delete(key);
  }
}

// A double-click or a retry from a flaky connection sends the same booking
// twice. Remember recent outcomes so the second request gets the first answer
// instead of "that time was just booked" for the bride's own appointment.
const RECENT_TTL_MS = 10 * 60_000;
const recentResults = new Map<string, { at: number; result: BookingResult }>();

function remember(reference: string, result: BookingResult) {
  const now = Date.now();
  recentResults.forEach((v, k) => {
    if (now - v.at > RECENT_TTL_MS) recentResults.delete(k);
  });
  if (result.ok) recentResults.set(reference, { at: now, result });
}

export async function createBooking(input: BookingInput): Promise<BookingResult> {
  const mode = bookingMode();
  if (mode === 'off') {
    return { ok: false, code: 'not_configured', message: 'Online booking is not open yet.' };
  }
  if (!isOfferedSlot(input.startsAt)) {
    return { ok: false, code: 'slot_unavailable', message: 'That time is no longer available. Please choose another.' };
  }

  const reference = referenceFor(input);
  const done = recentResults.get(reference);
  if (done && Date.now() - done.at <= RECENT_TTL_MS) return done.result;

  return withSlotLock(input.startsAt, async () => {
    // Another request for this exact booking may have finished while we queued.
    const again = recentResults.get(reference);
    if (again && Date.now() - again.at <= RECENT_TTL_MS) return again.result;

    const result = await book(input, reference, mode);
    remember(reference, result);
    return result;
  });
}

async function book(input: BookingInput, reference: string, mode: BookingMode): Promise<BookingResult> {
  const window = slotWindow(input.startsAt);
  const end = new Date(window.start.getTime() + bookingSettings.appointmentMinutes * 60_000);
  const details: BookingDetails = { ...input, endsAt: end.toISOString(), reference };

  if (mode === 'demo') {
    if (demoBusy().some((b) => overlaps(window, b))) {
      return { ok: false, code: 'slot_unavailable', message: 'That time was just booked. Please choose another.' };
    }
    demoBooked.push(window);
    console.info(`[booking demo] ${reference} ${input.startsAt} (nothing written or emailed)`);
    return { ok: true, reference, startsAt: details.startsAt, endsAt: details.endsAt, emailSent: false };
  }

  const config = graphConfig() as GraphConfig;

  // 1. Check the live calendar (never the cache) is still free for this slot.
  const before = await listBusy(config, window.start, window.end);
  if (before.some((b) => overlaps(window, b))) {
    invalidateAvailability();
    return { ok: false, code: 'slot_unavailable', message: 'That time was just booked. Please choose another.' };
  }

  // 2. Write the appointment. transactionId makes a retried request a no-op.
  const created = await createEvent(config, {
    subject: `${bookingSettings.eventSubject}: ${input.name}`,
    html: eventHtml(details),
    start: window.start,
    end,
    location: `${siteConfig.name}, ${shopAddress()}`,
    transactionId: reference,
  });
  invalidateAvailability();

  // 3. If another booking landed on this slot at the same moment, every
  //    contender applies the same strict order and only the winner stays.
  const after = await listBusy(config, window.start, window.end);
  const ours = after.find((b) => b.id === created.id) ?? { id: created.id, createdAt: null };
  const lost = after.some((b) => b.id !== created.id && overlaps(window, b) && outranks(b, ours));
  if (lost) {
    try {
      await deleteEvent(config, created.id);
    } catch (err) {
      // The slot stays blocked until the shop clears the stray event, which is
      // safer than a double booking. Make it loud so it gets noticed.
      console.error(`Booking ${reference}: could not remove losing event ${created.id}; clear it from the shop calendar.`, err);
    }
    invalidateAvailability();
    return { ok: false, code: 'slot_unavailable', message: 'That time was just booked. Please choose another.' };
  }

  // 4. Emails. The booking stands even if an email fails; the shop still has the calendar event.
  let emailSent = true;
  const notify = shopNotification(details);
  const confirm = brideConfirmation(details);
  const results = await Promise.allSettled([
    sendMail(config, {
      to: process.env.BOOKING_NOTIFY_EMAIL || siteConfig.email,
      replyTo: input.email,
      subject: notify.subject,
      html: notify.html,
    }),
    sendMail(config, {
      to: input.email,
      subject: confirm.subject,
      html: confirm.html,
      attachment: { name: 'rei-bridal-appointment.ics', contentType: 'text/calendar', content: bookingIcs(details) },
    }),
  ]);
  results.forEach((r, i) => {
    if (r.status === 'rejected') {
      console.error(`Booking ${reference}: ${i === 0 ? 'shop' : 'bride'} email failed:`, r.reason);
      if (i === 1) emailSent = false;
    }
  });

  return { ok: true, reference, startsAt: details.startsAt, endsAt: details.endsAt, emailSent };
}

export const bookingTimeZone = BOOKING_TIMEZONE;
