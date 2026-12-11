import { siteConfig } from '@/lib/config';
import { BOOKING_TIMEZONE } from './config';
import { formatSlotLong } from './time';

export interface BookingDetails {
  startsAt: string;
  endsAt: string;
  name: string;
  email: string;
  phone: string;
  weddingDate: string | null;
  guests: number;
  budget: string | null;
  notes: string | null;
  reference: string;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function shopAddress(): string {
  const a = siteConfig.address;
  return [a.street, a.city, a.county, a.postcode].filter(Boolean).join(', ');
}

function guestsLabel(n: number): string {
  if (n === 0) return 'Just the bride';
  return `${n} guest${n === 1 ? '' : 's'}`;
}

function weddingLabel(ymd: string | null): string {
  if (!ymd) return 'Not set yet';
  const [y, m, d] = ymd.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, d))
  );
}

function rows(b: BookingDetails): [string, string][] {
  return [
    ['Appointment', formatSlotLong(new Date(b.startsAt), BOOKING_TIMEZONE)],
    ['Name', b.name],
    ['Email', b.email],
    ['Phone', b.phone],
    ['Wedding date', weddingLabel(b.weddingDate)],
    ['Guests', guestsLabel(b.guests)],
    ['Budget', b.budget ?? 'Not given'],
    ['Notes', b.notes ?? '—'],
    ['Reference', b.reference],
  ];
}

function table(data: [string, string][]): string {
  return `<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;font-family:Arial,sans-serif;font-size:14px;color:#2a2a2c">${data
    .map(
      ([k, v]) =>
        `<tr><td style="padding:8px 16px 8px 0;border-bottom:1px solid #ede5d8;color:#7a7266;white-space:nowrap;vertical-align:top">${escapeHtml(
          k
        )}</td><td style="padding:8px 0;border-bottom:1px solid #ede5d8;white-space:pre-wrap">${escapeHtml(v)}</td></tr>`
    )
    .join('')}</table>`;
}

function frame(inner: string): string {
  return `<!doctype html><html><body style="margin:0;background:#faf7f2;padding:32px 16px"><div style="max-width:560px;margin:0 auto;background:#ffffff;padding:32px;border-top:3px solid #c9b882">
<div style="font-family:Georgia,serif;color:#a89660;letter-spacing:.2em;font-size:22px">REI</div>
<div style="font-family:Arial,sans-serif;color:#a89660;letter-spacing:.5em;font-size:9px;text-transform:uppercase;margin-bottom:24px">Bridal</div>
${inner}
</div></body></html>`;
}

/** Calendar event body in the shop's Outlook. */
export function eventHtml(b: BookingDetails): string {
  return `<p style="font-family:Arial,sans-serif">Booked on the website.</p>${table(rows(b))}`;
}

export function shopNotification(b: BookingDetails) {
  const when = formatSlotLong(new Date(b.startsAt), BOOKING_TIMEZONE);
  return {
    subject: `New booking: ${b.name}, ${when}`,
    html: frame(
      `<h1 style="font-family:Georgia,serif;font-weight:normal;font-size:26px;margin:0 0 8px">New appointment booked</h1>
<p style="font-family:Arial,sans-serif;font-size:14px;color:#555;margin:0 0 20px">It has been added to the shop calendar. Reply to this email to contact the bride.</p>
${table(rows(b))}`
    ),
  };
}

export function brideConfirmation(b: BookingDetails) {
  const when = formatSlotLong(new Date(b.startsAt), BOOKING_TIMEZONE);
  const first = b.name.split(/\s+/)[0] || b.name;
  return {
    subject: `Your REI Bridal appointment, ${when}`,
    html: frame(
      `<h1 style="font-family:Georgia,serif;font-weight:normal;font-size:26px;margin:0 0 16px">You're booked in, ${escapeHtml(first)}</h1>
<p style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#2a2a2c;margin:0 0 8px"><strong>${escapeHtml(when)}</strong></p>
<p style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#2a2a2c;margin:0 0 20px">${escapeHtml(siteConfig.name)}, ${escapeHtml(shopAddress())}</p>
<p style="font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#555;margin:0 0 20px">We've attached a calendar invite. If you need to change or cancel, just reply to this email and we'll sort it out.</p>
<p style="font-family:Arial,sans-serif;font-size:12px;color:#7a7266;margin:0">Reference ${escapeHtml(b.reference)}</p>`
    ),
  };
}

function icsEscape(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

function icsDate(iso: string): string {
  return iso.replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

export function bookingIcs(b: BookingDetails): string {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//REI Bridal//Booking//EN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${b.reference}@reibridal.ie`,
    `DTSTAMP:${icsDate(new Date().toISOString())}`,
    `DTSTART:${icsDate(b.startsAt)}`,
    `DTEND:${icsDate(b.endsAt)}`,
    `SUMMARY:${icsEscape(`Bridal appointment at ${siteConfig.name}`)}`,
    `LOCATION:${icsEscape(shopAddress())}`,
    `DESCRIPTION:${icsEscape(`Reference ${b.reference}. To change or cancel, email ${siteConfig.email}.`)}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
