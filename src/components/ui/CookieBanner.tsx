'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { CONSENT_EVENT, CONSENT_KEY, OPEN_SETTINGS_EVENT, analyticsEnabled } from '@/lib/analytics';

export default function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem(CONSENT_KEY);
    // With analytics on, "acknowledged" (from the earlier essential-only notice) is not a choice.
    if (!consent || (analyticsEnabled && consent === 'acknowledged')) setVisible(true);
    const reopen = () => setVisible(true);
    window.addEventListener(OPEN_SETTINGS_EVENT, reopen);
    return () => window.removeEventListener(OPEN_SETTINGS_EVENT, reopen);
  }, []);

  const choose = (value: 'accepted' | 'declined' | 'acknowledged') => {
    localStorage.setItem(CONSENT_KEY, value);
    window.dispatchEvent(new Event(CONSENT_EVENT));
    setVisible(false);
  };

  if (!visible) return null;

  const link = (
    <Link href="/cookie-policy" className="underline text-champagne hover:text-champagne-light">
      Learn more
    </Link>
  );

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 p-4 md:p-6 bg-charcoal-deep border-t border-champagne/20">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <p className="text-xs font-light text-ivory/60 leading-relaxed max-w-2xl">
          {analyticsEnabled ? (
            <>
              We use essential storage to make this website work, and, only if you accept, Google Analytics
              cookies to understand how the site is used. We do not use advertising cookies. {link}.
            </>
          ) : (
            <>
              We only use essential storage to make this website work, plus a spam check on the booking form. We do
              not use advertising or analytics cookies. {link}.
            </>
          )}
        </p>
        <div className="flex gap-3 flex-shrink-0">
          {analyticsEnabled ? (
            <>
              <button
                onClick={() => choose('declined')}
                className="px-6 py-2.5 text-xs tracking-widest uppercase font-light text-ivory/40 hover:text-ivory transition-colors border border-ivory/10 hover:border-ivory/30"
              >
                Decline
              </button>
              <button
                onClick={() => choose('accepted')}
                className="px-6 py-2.5 text-xs tracking-widest uppercase font-light bg-champagne text-charcoal-dark hover:bg-champagne-light transition-colors"
              >
                Accept
              </button>
            </>
          ) : (
            <button
              onClick={() => choose('acknowledged')}
              className="px-6 py-2.5 text-xs tracking-widest uppercase font-light bg-champagne text-charcoal-dark hover:bg-champagne-light transition-colors"
            >
              Got it
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
