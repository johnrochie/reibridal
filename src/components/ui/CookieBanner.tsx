'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';

export default function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem('rei-cookie-consent');
    if (!consent) setVisible(true);
  }, []);

  const dismiss = () => {
    localStorage.setItem('rei-cookie-consent', 'acknowledged');
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 p-4 md:p-6 bg-charcoal-deep border-t border-champagne/20">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <p className="text-xs font-light text-ivory/60 leading-relaxed max-w-2xl">
          We only use essential storage to make this website work, plus a spam check on the booking
          form. We do not use advertising or analytics cookies.{' '}
          <Link href="/cookie-policy" className="underline text-champagne hover:text-champagne-light">
            Learn more
          </Link>
          .
        </p>
        <div className="flex gap-3 flex-shrink-0">
          <button
            onClick={dismiss}
            className="px-6 py-2.5 text-xs tracking-widest uppercase font-light bg-champagne text-charcoal-dark hover:bg-champagne-light transition-colors"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
