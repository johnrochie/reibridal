'use client';
import { OPEN_SETTINGS_EVENT, analyticsEnabled } from '@/lib/analytics';

/** Footer link that reopens the cookie notice so a visitor can change their choice. */
export default function CookieSettingsLink({ className }: { className?: string }) {
  if (!analyticsEnabled) return null;
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(OPEN_SETTINGS_EVENT))}>
      Cookie Settings
    </button>
  );
}
