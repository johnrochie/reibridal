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
import { availableSlots, candidateSlots, isOfferedSlot, overlaps, slotWindow, type BusyInterval, type DayAvailability } from './slots';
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
  if (process.env.BOOKING_DEMO === 'true') return 'demo';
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

export async function getAvailability(): Promise<DayAvailability[]> {
  const mode = bookingMode();
  if (mode === 'off') return [];
  if (mode === 'demo') return availableSlots(demoBusy());
  const { start, end } = horizon();
  const busy = await listBusy(graphConfig() as GraphConfig, start, end);
  return availableSlots(busy);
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

const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');

export function validateBooking(body: Record<string, unknown>, now = new Date()): ValidationResult {
  const startsAt = typeof body.startsAt === 'string' ? body.startsAt : '';
  if (!startsAt || Number.isNaN(Date.parse(startsAt))) {
    return { ok: false, field: 'startsAt', message: 'Please choose a time.' };
  }
  const name = clean(body.name, 120);
  if (name.length < 2) return { ok: false, field: 'name', message: 'Please enter your name.' };
  const email = clean(body.email, 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { ok: false, field: 'email', message: 'Please enter a valid email address.' };
  }
  const phone = clean(body.phone, 40);
  if (phone.replace(/[^\d]/g, '').length < 7) {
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
  const notes = typeof body.notes === 'string' && body.notes.trim() ? body.notes.trim().slice(0, 2000) : null;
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

export async function createBooking(input: BookingInput): Promise<BookingResult> {
  const mode = bookingMode();
  if (mode === 'off') {
    return { ok: false, code: 'not_configured', message: 'Online booking is not open yet.' };
  }
  if (!isOfferedSlot(input.startsAt)) {
    return { ok: false, code: 'slot_unavailable', message: 'That time is no longer available. Please choose another.' };
  }

  const window = slotWindow(input.startsAt);
  const end = new Date(window.start.getTime() + bookingSettings.appointmentMinutes * 60_000);
  const reference = referenceFor(input);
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

  // 1. Check the calendar is still free for this slot.
  const before = await listBusy(config, window.start, window.end);
  if (before.some((b) => overlaps(window, b))) {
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

  // 3. If two brides booked the same slot at the same moment, the earlier event keeps it.
  const after = await listBusy(config, window.start, window.end);
  const rivals = after.filter((b) => b.id !== created.id && overlaps(window, b));
  const ours = after.find((b) => b.id === created.id);
  const lost = rivals.some((r) => !r.createdAt || !ours?.createdAt || r.createdAt <= ours.createdAt);
  if (lost) {
    await deleteEvent(config, created.id).catch((err) => console.error('Booking rollback failed:', err));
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
