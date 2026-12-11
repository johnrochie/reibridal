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

const REQUEST_TIMEOUT_MS = 8000;
const MAX_ATTEMPTS = 3;

let cachedToken: { value: string; expiresAt: number } | null = null;
let tokenInFlight: Promise<string> | null = null;

async function fetchToken(config: GraphConfig): Promise<string> {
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
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  // Never include the response body: it can echo the client id and tenant.
  if (!res.ok) throw new Error(`Microsoft sign-in failed (${res.status})`);
  const json = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = { value: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 };
  return json.access_token;
}

/** One shared sign-in at a time, so a burst of requests does not stampede Microsoft. */
async function accessToken(config: GraphConfig, forceRefresh = false): Promise<string> {
  if (!forceRefresh && cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;
  if (forceRefresh) cachedToken = null;
  tokenInFlight ??= fetchToken(config).finally(() => {
    tokenInFlight = null;
  });
  return tokenInFlight;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function retryDelay(res: Response | null, attempt: number): number {
  const header = Number(res?.headers.get('retry-after'));
  const base = Number.isFinite(header) && header > 0 ? header * 1000 : 400 * 2 ** attempt;
  return Math.min(base, 4000);
}

export class GraphError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/**
 * Calls Graph with a timeout and limited retries. Reads (GET) are retried on
 * throttling and server errors. Writes are retried ONLY on 429 (Microsoft did
 * not process them), never on 5xx or timeouts, so an email is never sent twice.
 * Event creation is the exception: it carries a transactionId, so it is safe.
 */
async function graph<T>(
  config: GraphConfig,
  path: string,
  init: RequestInit = {},
  options: { idempotent?: boolean } = {}
): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  const safeToRetry = method === 'GET' || options.idempotent === true;
  const url = path.startsWith('https://') ? path : `${GRAPH}${path}`;
  // A paging link must stay on Graph; refuse to send our token anywhere else.
  if (!url.startsWith(`${GRAPH}/`)) throw new Error('Refusing to call a non-Graph URL.');

  let refreshed = false;
  for (let attempt = 0; ; attempt++) {
    let res: Response | null = null;
    let networkError: unknown = null;
    try {
      res = await fetch(url, {
        ...init,
        headers: {
          Authorization: `Bearer ${await accessToken(config, false)}`,
          'Content-Type': 'application/json',
          Prefer: 'outlook.timezone="UTC"',
          ...(init.headers ?? {}),
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      networkError = err;
    }

    if (res?.ok) {
      if (res.status === 202 || res.status === 204) return undefined as T;
      return (await res.json()) as T;
    }

    if (res?.status === 401 && !refreshed) {
      refreshed = true;
      await accessToken(config, true);
      continue;
    }

    const status = res?.status ?? 0;
    const retryable =
      attempt < MAX_ATTEMPTS - 1 &&
      (status === 429 || (safeToRetry && (networkError !== null || status === 500 || status === 502 || status === 503 || status === 504)));
    if (retryable) {
      await sleep(retryDelay(res, attempt));
      continue;
    }

    if (networkError) throw new GraphError(`Microsoft Graph ${method} ${path.split('?')[0]} did not respond`, 0);
    const detail = await res!.text().catch(() => '');
    // Log the Graph error code only; the body can contain names and addresses.
    const code = /"code"\s*:\s*"([^"]+)"/.exec(detail)?.[1] ?? 'unknown';
    throw new GraphError(`Microsoft Graph ${method} ${path.split('?')[0]} failed (${status} ${code})`, status);
  }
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
  }, { idempotent: true });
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
