/**
 * REI Bridal appointment booking settings.
 *
 * Bookable slots come from the weekly pattern below. Anything already busy in
 * the shop's Microsoft 365 calendar (other appointments, days off, an all-day
 * "Closed" event) removes the slots it overlaps, so the shop blocks time from
 * Outlook rather than from the website.
 *
 * Confirmed by REI (Dec 2026): Tuesday to Saturday, four start times, 90-minute
 * appointments with a 30-minute reset, 48 hours' notice, 60 days ahead. Shorter
 * notice is handled by phone. Guests are agreed on the phone, not in the form.
 */

export const BOOKING_TIMEZONE = 'Europe/Dublin';

/** 0 = Sunday … 6 = Saturday. Times are local shop time, 24h "HH:MM". */
export const WEEKLY_SLOTS: Record<number, string[]> = {
  0: [],
  1: [],
  2: ['10:00', '12:00', '14:00', '16:00'],
  3: ['10:00', '12:00', '14:00', '16:00'],
  4: ['10:00', '12:00', '14:00', '16:00'],
  5: ['10:00', '12:00', '14:00', '16:00'],
  6: ['10:00', '12:00', '14:00', '16:00'],
};

export const bookingSettings = {
  /** How long the calendar event lasts. */
  appointmentMinutes: 90,
  /** Kept clear after each appointment to reset the room. 90 + 30 fills each 2-hour start. */
  bufferMinutes: 30,
  /** Earliest a bride can book, counted from now. */
  minNoticeHours: 48,
  /** How far ahead slots are offered. */
  horizonDays: 60,
  /** Subject prefix for events written to the shop calendar. */
  eventSubject: 'Bridal appointment',
};
