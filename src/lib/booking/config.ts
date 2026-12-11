/**
 * REI Bridal appointment booking settings.
 *
 * Bookable slots come from the weekly pattern below. Anything already busy in
 * the shop's Microsoft 365 calendar (other appointments, days off, an all-day
 * "Closed" event) removes the slots it overlaps, so the shop blocks time from
 * Outlook rather than from the website.
 *
 * TO CONFIRM WITH REI: slot times, appointment length, guest limit and budget
 * bands are working defaults based on the published opening hours.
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
  appointmentMinutes: 120,
  /** Kept clear after each appointment. 0 because the 2-hour slots run back to back. */
  bufferMinutes: 0,
  /** Earliest a bride can book, counted from now. */
  minNoticeHours: 24,
  /** How far ahead slots are offered. */
  horizonDays: 90,
  /** Highest number of guests offered in the form. */
  maxGuests: 4,
  /** Subject prefix for events written to the shop calendar. */
  eventSubject: 'Bridal appointment',
};

export const BUDGET_BANDS = [
  'Under €1,500',
  '€1,500 – €2,500',
  '€2,500 – €3,500',
  '€3,500+',
  'Not sure yet',
] as const;

export type BudgetBand = (typeof BUDGET_BANDS)[number];
