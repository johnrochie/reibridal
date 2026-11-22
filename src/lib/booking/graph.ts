import type { BusyInterval } from './slots';

/**
 * Microsoft Graph access for the shop's Microsoft 365 mailbox.
 * Server only: import from API routes, never from client components.
 *
 * Uses an Entra ID (Azure AD) app registration with the client-credentials
 * flow and these APPLICATION permissions (admin consent required):
 *   - Calendars.ReadWrite   read busy times, write booked appointments
 *   - Mail.Send             send the shop notification and bride confirmation
 * Restrict the app to the booking mailbox only with an Exchange application
 * access policy (or RBAC for Applications) so it cannot touch other mailboxes.
 */

const GRAPH = 'https://graph.microsoft.com/v1.0';

export interface GraphConfig {
  tenantId: string;
  clientId: string;
  clientSecret: string;
  mailbox: string;
  calendarId?: string;
}

export function graphConfig(): GraphConfig | null {
  const tenantId = process.env.MS_TENANT_ID;
  const clientId = process.env.MS_CLIENT_ID;
  const clientSecret = process.env.MS_CLIENT_SECRET;
  const mailbox = process.env.MS_BOOKING_MAILBOX;
  if (!tenantId || !clientId || !clientSecret || !mailbox) return null;
  return { tenantId, clientId, clientSecret, mailbox, calendarId: process.env.MS_BOOKING_CALENDAR_ID || undefined };
}

let cachedToken: { value: string; expiresAt: number } | null = null;

async function accessToken(config: GraphConfig): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;
  const res = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(config.tenantId)}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: config.clientId,
      client_secret: config.clientSecret,
      scope: 'https://graph.microsoft.com/.default',
    }),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Microsoft sign-in failed (${res.status})`);
  const json = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = { value: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 };
  return json.access_token;
}

async function graph<T>(config: GraphConfig, path: string, init: RequestInit = {}): Promise<T> {
  const token = await accessToken(config);
  const res = await fetch(path.startsWith('https://') ? path : `${GRAPH}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Prefer: 'outlook.timezone="UTC"',
      ...(init.headers ?? {}),
    },
    cache: 'no-store',
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Microsoft Graph ${init.method ?? 'GET'} ${path.split('?')[0]} failed (${res.status}) ${detail.slice(0, 300)}`);
  }
  if (res.status === 202 || res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

function mailboxPath(config: GraphConfig) {
  return `/users/${encodeURIComponent(config.mailbox)}`;
}

function calendarPath(config: GraphConfig) {
  return config.calendarId
    ? `${mailboxPath(config)}/calendars/${encodeURIComponent(config.calendarId)}`
    : `${mailboxPath(config)}/calendar`;
}

interface GraphEvent {
  id: string;
  start: { dateTime: string };
  end: { dateTime: string };
  showAs?: string;
  isCancelled?: boolean;
  createdDateTime?: string;
}

/** Graph returns UTC wall times without a zone marker when asked for UTC. */
function utc(dateTime: string): Date {
  return new Date(/[zZ]|[+-]\d\d:\d\d$/.test(dateTime) ? dateTime : `${dateTime}Z`);
}

export interface CalendarBusy extends BusyInterval {
  id: string;
  createdAt: Date | null;
}

/** Everything in the calendar that blocks time between start and end. */
export async function listBusy(config: GraphConfig, start: Date, end: Date): Promise<CalendarBusy[]> {
  const params = new URLSearchParams({
    startDateTime: start.toISOString(),
    endDateTime: end.toISOString(),
    $select: 'id,start,end,showAs,isCancelled,createdDateTime',
    $top: '500',
  });
  let url: string | null = `${calendarPath(config)}/calendarView?${params}`;
  const out: CalendarBusy[] = [];
  for (let page = 0; url && page < 20; page++) {
    const json: { value: GraphEvent[]; '@odata.nextLink'?: string } = await graph(config, url);
    for (const ev of json.value) {
      if (ev.isCancelled || ev.showAs === 'free') continue;
      out.push({
        id: ev.id,
        start: utc(ev.start.dateTime),
        end: utc(ev.end.dateTime),
        createdAt: ev.createdDateTime ? new Date(ev.createdDateTime) : null,
      });
    }
    url = json['@odata.nextLink'] ?? null;
  }
  return out;
}

export interface NewEvent {
  subject: string;
  html: string;
  start: Date;
  end: Date;
  location: string;
  /** Stops a retried request from creating the same appointment twice. */
  transactionId: string;
}

export async function createEvent(config: GraphConfig, event: NewEvent): Promise<{ id: string }> {
  const iso = (d: Date) => d.toISOString().replace('Z', '');
  return graph<{ id: string }>(config, `${calendarPath(config)}/events`, {
    method: 'POST',
    body: JSON.stringify({
      subject: event.subject,
      body: { contentType: 'HTML', content: event.html },
      start: { dateTime: iso(event.start), timeZone: 'UTC' },
      end: { dateTime: iso(event.end), timeZone: 'UTC' },
      location: { displayName: event.location },
      showAs: 'busy',
      categories: ['Website booking'],
      isReminderOn: true,
      reminderMinutesBeforeStart: 60,
      transactionId: event.transactionId,
    }),
  });
}

export async function deleteEvent(config: GraphConfig, id: string): Promise<void> {
  await graph(config, `${mailboxPath(config)}/events/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export interface OutgoingMail {
  to: string;
  replyTo?: string;
  subject: string;
  html: string;
  attachment?: { name: string; contentType: string; content: string };
}

export async function sendMail(config: GraphConfig, mail: OutgoingMail): Promise<void> {
  await graph(config, `${mailboxPath(config)}/sendMail`, {
    method: 'POST',
    body: JSON.stringify({
      message: {
        subject: mail.subject,
        body: { contentType: 'HTML', content: mail.html },
        toRecipients: [{ emailAddress: { address: mail.to } }],
        ...(mail.replyTo ? { replyTo: [{ emailAddress: { address: mail.replyTo } }] } : {}),
        ...(mail.attachment
          ? {
              attachments: [
                {
                  '@odata.type': '#microsoft.graph.fileAttachment',
                  name: mail.attachment.name,
                  contentType: mail.attachment.contentType,
                  contentBytes: Buffer.from(mail.attachment.content, 'utf8').toString('base64'),
                },
              ],
            }
          : {}),
      },
      saveToSentItems: true,
    }),
  });
}
