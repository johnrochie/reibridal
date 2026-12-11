import { BOOKING_TIMEZONE, WEEKLY_SLOTS, bookingSettings } from './config';
import { addDaysYmd, weekdayOfYmd, ymdInZone, zonedTimeToUtc } from './time';

export interface BusyInterval {
  start: Date;
  end: Date;
}

export interface Slot {
  /** ISO instant (UTC). */
  startsAt: string;
  /** Local shop time "HH:MM". */
  time: string;
}

export interface DayAvailability {
  date: string;
  slots: Slot[];
}

export interface SlotOptions {
  now?: Date;
  days?: number;
  weekly?: Record<number, string[]>;
  appointmentMinutes?: number;
  bufferMinutes?: number;
  minNoticeHours?: number;
  timeZone?: string;
}

function resolve(options: SlotOptions) {
  return {
    now: options.now ?? new Date(),
    days: Math.min(options.days ?? bookingSettings.horizonDays, bookingSettings.horizonDays),
    weekly: options.weekly ?? WEEKLY_SLOTS,
    appointmentMinutes: options.appointmentMinutes ?? bookingSettings.appointmentMinutes,
    bufferMinutes: options.bufferMinutes ?? bookingSettings.bufferMinutes,
    minNoticeHours: options.minNoticeHours ?? bookingSettings.minNoticeHours,
    timeZone: options.timeZone ?? BOOKING_TIMEZONE,
  };
}

/** Every slot in the weekly pattern inside the window, before calendar checks. */
export function candidateSlots(options: SlotOptions = {}): DayAvailability[] {
  const o = resolve(options);
  const today = ymdInZone(o.now, o.timeZone);
  const earliest = o.now.getTime() + o.minNoticeHours * 3600_000;
  const out: DayAvailability[] = [];
  for (let i = 0; i < o.days; i++) {
    const date = addDaysYmd(today, i);
    const times = o.weekly[weekdayOfYmd(date)] ?? [];
    const slots = times
      .map((time) => ({ time, start: zonedTimeToUtc(date, time, o.timeZone) }))
      .filter(({ start }) => start.getTime() >= earliest)
      .map(({ time, start }) => ({ time, startsAt: start.toISOString() }));
    out.push({ date, slots });
  }
  return out;
}

/** The window a slot occupies, including the buffer after it. */
export function slotWindow(startsAt: string | Date, options: SlotOptions = {}): BusyInterval {
  const o = resolve(options);
  const start = new Date(startsAt);
  return {
    start,
    end: new Date(start.getTime() + (o.appointmentMinutes + o.bufferMinutes) * 60_000),
  };
}

export function overlaps(a: BusyInterval, b: BusyInterval): boolean {
  return a.start < b.end && b.start < a.end;
}

export interface RankedEvent {
  id: string;
  createdAt: Date | null;
}

/**
 * Strict total order used when two bookings land on the same slot at once.
 * The event created first wins; equal or missing creation times fall back to
 * comparing ids, and an event with no creation time loses to one that has it.
 * Because every contender applies the SAME order, exactly one of them keeps
 * the slot (the old rule let both sides delete themselves, or both stay).
 */
export function outranks(a: RankedEvent, b: RankedEvent): boolean {
  const ta = a.createdAt ? a.createdAt.getTime() : Number.POSITIVE_INFINITY;
  const tb = b.createdAt ? b.createdAt.getTime() : Number.POSITIVE_INFINITY;
  if (ta !== tb) return ta < tb;
  return a.id < b.id;
}

/** Candidate slots with anything overlapping a busy interval removed. */
export function availableSlots(busy: BusyInterval[], options: SlotOptions = {}): DayAvailability[] {
  return candidateSlots(options).map((day) => ({
    date: day.date,
    slots: day.slots.filter((slot) => {
      const window = slotWindow(slot.startsAt, options);
      return !busy.some((b) => overlaps(window, b));
    }),
  }));
}

/** True when the instant is a real slot in the pattern and inside the booking window. */
export function isOfferedSlot(startsAt: string, options: SlotOptions = {}): boolean {
  return candidateSlots(options).some((day) => day.slots.some((s) => s.startsAt === startsAt));
}
