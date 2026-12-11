/**
 * Request-level protections for the booking API. Server only.
 *
 * Nothing here needs a database: limits are per server instance (best effort),
 * so they slow abuse down rather than stop a determined attacker. The calendar
 * check in `service.ts` remains the real guard against double bookings, and
 * Cloudflare Turnstile (optional, below) is the real guard against bots.
 */

/** Sliding-window limiter with bounded memory (expired entries are evicted, never wiped wholesale). */
export class RateLimiter {
  private hits = new Map<string, number[]>();

  constructor(
    private readonly windowMs: number,
    private readonly max: number,
    private readonly maxKeys = 5000
  ) {}

  /** Records an attempt and returns true when the key is over its limit. */
  limited(key: string, now = Date.now()): boolean {
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    recent.push(now);
    // Re-insert so the Map stays ordered by most recent use.
    this.hits.delete(key);
    this.hits.set(key, recent);
    if (this.hits.size > this.maxKeys) this.evict(now);
    return recent.length > this.max;
  }

  private evict(now: number) {
    const expired: string[] = [];
    this.hits.forEach((times, key) => {
      if (times.every((t: number) => now - t >= this.windowMs)) expired.push(key);
    });
    expired.forEach((key) => this.hits.delete(key));
    // Still too big (a flood of live keys): drop the oldest-used keys.
    const keys: string[] = [];
    this.hits.forEach((_times, key) => keys.push(key));
    for (let i = 0; this.hits.size > this.maxKeys && i < keys.length; i++) this.hits.delete(keys[i]);
  }
}

/**
 * The visitor's IP. On Vercel the platform sets `x-vercel-forwarded-for` and
 * overwrites `x-forwarded-for`, so those can be trusted. Elsewhere a client can
 * put anything in `x-forwarded-for`, so only the LAST hop (added by our own
 * proxy) is used, never the first.
 */
export function clientIp(headers: Headers): string {
  const vercel = headers.get('x-vercel-forwarded-for')?.split(',')[0].trim();
  if (vercel) return vercel;
  const real = headers.get('x-real-ip')?.trim();
  if (real) return real;
  const forwarded = headers.get('x-forwarded-for')?.split(',').map((s) => s.trim()).filter(Boolean);
  return forwarded?.[forwarded.length - 1] ?? 'unknown';
}

/**
 * CSRF / cross-site posting guard. Browsers always send `Origin` on a POST,
 * so a missing or foreign Origin is refused. Allowed: the site's own host and
 * (outside production) localhost.
 */
export function isSameOrigin(headers: Headers, siteUrl: string, env: NodeJS.ProcessEnv = process.env): boolean {
  const origin = headers.get('origin');
  if (!origin) return false;
  let originHost: string;
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    return false;
  }
  const allowed = new Set<string>();
  try {
    const site = new URL(siteUrl).host.toLowerCase();
    allowed.add(site);
    allowed.add(site.startsWith('www.') ? site.slice(4) : `www.${site}`);
  } catch {
    /* ignore a malformed site URL */
  }
  // Vercel preview/branch deployments serve from their own hostname.
  if (env.VERCEL_URL) allowed.add(env.VERCEL_URL.toLowerCase());
  if (env.VERCEL_BRANCH_URL) allowed.add(env.VERCEL_BRANCH_URL.toLowerCase());
  if (allowed.has(originHost)) return true;
  // Local development only: any port on localhost.
  if (env.NODE_ENV !== 'production') {
    const hostname = originHost.replace(/:\d+$/, '');
    return hostname === 'localhost' || hostname === '127.0.0.1';
  }
  return false;
}

export type BodyResult =
  | { ok: true; value: Record<string, unknown> }
  | { ok: false; status: 400 | 413 | 415; message: string };

/** Reads a small JSON object body, refusing anything oversized or not JSON. */
export async function readJsonBody(request: Request, maxBytes = 16 * 1024): Promise<BodyResult> {
  const type = request.headers.get('content-type') ?? '';
  if (!type.toLowerCase().startsWith('application/json')) {
    return { ok: false, status: 415, message: 'Unsupported request.' };
  }
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > maxBytes) return { ok: false, status: 413, message: 'Request too large.' };

  let text: string;
  try {
    // Read in chunks so a lying or missing Content-Length cannot bypass the cap.
    const reader = request.body?.getReader();
    if (!reader) return { ok: false, status: 400, message: 'Invalid request.' };
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, status: 413, message: 'Request too large.' };
      }
      chunks.push(value);
    }
    text = Buffer.concat(chunks).toString('utf8');
  } catch {
    return { ok: false, status: 400, message: 'Invalid request.' };
  }

  try {
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, status: 400, message: 'Invalid request.' };
    }
    return { ok: true, value: parsed as Record<string, unknown> };
  } catch {
    return { ok: false, status: 400, message: 'Invalid request.' };
  }
}

// ── Text hygiene ─────────────────────────────────────────────

// C0/C1 control characters (except tab/newline when allowed), plus Unicode
// line/paragraph separators and bidirectional overrides used to spoof text.
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u2028\u2029\u202A-\u202E\u2066-\u2069\u200B-\u200F\uFEFF]/g;

/** One-line text: control characters removed, whitespace collapsed, length capped. */
export function cleanLine(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(CONTROL, '').replace(/\s+/g, ' ').trim().slice(0, max);
}

/** Multi-line text: control characters removed, newlines kept (max 3 in a row). */
export function cleanText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/\r\n?/g, '\n')
    .replace(CONTROL, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim()
    .slice(0, max);
}

// ── Bot check (Cloudflare Turnstile, optional) ───────────────

/** True when a Turnstile secret is configured and tokens must be supplied. */
export function turnstileRequired(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.TURNSTILE_SECRET_KEY);
}

/**
 * Verifies a Turnstile token with Cloudflare. When no secret is configured the
 * check is skipped. If it IS configured, any failure (including Cloudflare
 * being unreachable) refuses the booking: failing open would defeat the point.
 */
export async function verifyTurnstile(
  token: unknown,
  ip: string,
  env: NodeJS.ProcessEnv = process.env,
  fetchImpl: typeof fetch = fetch
): Promise<boolean> {
  const secret = env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (typeof token !== 'string' || token.length < 10 || token.length > 2048) return false;
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip && ip !== 'unknown') body.set('remoteip', ip);
    const res = await fetchImpl('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(5000),
      cache: 'no-store',
    });
    if (!res.ok) return false;
    const json = (await res.json()) as { success?: boolean };
    return json.success === true;
  } catch {
    return false;
  }
}
