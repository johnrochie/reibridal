/**
 * Google Analytics (GA4) is only active when a measurement ID is configured, and only
 * runs for visitors who click Accept on the cookie notice.
 *
 * Set NEXT_PUBLIC_GA_MEASUREMENT_ID (looks like G-XXXXXXXXXX) in Vercel, then redeploy.
 * Unset, no analytics code loads and the policies say no analytics is used.
 */
export const GA_MEASUREMENT_ID = (process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? '').trim();
export const analyticsEnabled = /^G-[A-Z0-9]{4,}$/.test(GA_MEASUREMENT_ID);

export const CONSENT_KEY = 'rei-cookie-consent';
export const CONSENT_EVENT = 'rei-consent-change';
export const OPEN_SETTINGS_EVENT = 'rei-cookie-settings';
