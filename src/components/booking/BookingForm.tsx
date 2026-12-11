'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { siteConfig } from '@/lib/config';
import { BOOKING_TIMEZONE, BUDGET_BANDS, bookingSettings } from '@/lib/booking/config';
import TurnstileWidget from './TurnstileWidget';

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '';

type Slot = { startsAt: string; time: string };
type Day = { date: string; slots: Slot[] };
type Mode = 'calendar' | 'demo' | 'off';
type Step = 'when' | 'details' | 'done';

interface Confirmation {
  reference: string;
  startsAt: string;
  email: string;
  emailSent: boolean;
}

const inputClass =
  'w-full bg-transparent border-b border-ivory/20 focus:border-champagne py-3 text-sm font-light text-ivory placeholder:text-ivory/30 outline-none transition-colors';
const labelClass = 'block text-xs tracking-widest uppercase font-light text-ivory/50 mb-2';
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function fromYmd(ymd: string) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
function toYmd(date: Date) {
  return date.toISOString().slice(0, 10);
}
function monthKey(ymd: string) {
  return ymd.slice(0, 7);
}
function shiftMonth(key: string, n: number) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return toYmd(d).slice(0, 7);
}
const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-IE', { timeZone: 'UTC', ...opts });
const longDate = (ymd: string) => fmt({ weekday: 'long', day: 'numeric', month: 'long' }).format(fromYmd(ymd));
const monthTitle = (key: string) => fmt({ month: 'long', year: 'numeric' }).format(fromYmd(`${key}-01`));
const slotLong = (iso: string) =>
  new Intl.DateTimeFormat('en-IE', {
    timeZone: BOOKING_TIMEZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(iso));

function StepMarker({ step }: { step: Step }) {
  const steps: [Step, string][] = [
    ['when', 'Date & time'],
    ['details', 'Your details'],
    ['done', 'Confirmed'],
  ];
  const current = steps.findIndex(([s]) => s === step);
  return (
    <ol className="flex flex-wrap gap-x-6 gap-y-2 mb-10" aria-label="Booking steps">
      {steps.map(([id, label], i) => (
        <li
          key={id}
          aria-current={i === current ? 'step' : undefined}
          className={`flex items-center gap-2 text-xs tracking-widest uppercase font-light ${
            i === current ? 'text-champagne' : i < current ? 'text-ivory/60' : 'text-ivory/30'
          }`}
        >
          <span
            className={`w-5 h-5 inline-flex items-center justify-center border text-[10px] ${
              i <= current ? 'border-champagne' : 'border-ivory/20'
            }`}
          >
            {i + 1}
          </span>
          {label}
        </li>
      ))}
    </ol>
  );
}

export default function BookingForm() {
  const [mode, setMode] = useState<Mode | null>(null);
  const [days, setDays] = useState<Day[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  const [month, setMonth] = useState<string | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [step, setStep] = useState<Step>('when');
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    weddingDate: '',
    guests: '0',
    budget: '',
    notes: '',
    website: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [widgetKey, setWidgetKey] = useState(0);
  const [error, setError] = useState<{ field?: string; message: string } | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetch('/api/booking/availability', { cache: 'no-store' });
      const json = await res.json();
      if (!json.ok) throw new Error(json.message || 'We could not load available times.');
      setMode(json.mode);
      setDays(json.days);
      const first: string | undefined = json.days[0]?.date;
      setMonth((m) => m ?? (first ? monthKey(first) : null));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'We could not load available times.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const byDate = useMemo(() => new Map(days.map((d) => [d.date, d])), [days]);
  const firstMonth = days[0] ? monthKey(days[0].date) : null;
  const lastMonth = days.length ? monthKey(days[days.length - 1].date) : null;

  const grid = useMemo(() => {
    if (!month) return [];
    const start = fromYmd(`${month}-01`);
    const lead = (start.getUTCDay() + 6) % 7; // Monday first
    const cells: (string | null)[] = Array.from({ length: lead }, () => null);
    for (let d = new Date(start); toYmd(d).startsWith(month); d.setUTCDate(d.getUTCDate() + 1)) {
      cells.push(toYmd(d));
    }
    while (cells.length % 7) cells.push(null);
    return cells;
  }, [month]);

  const today = new Date().toISOString().slice(0, 10);
  const selectedDay = date ? byDate.get(date) : undefined;
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!slot || submitting) return;
    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setError({ message: 'Please complete the check below, then confirm again.' });
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, guests: Number(form.guests), startsAt: slot.startsAt, turnstileToken }),
      });
      const json = await res.json();
      if (!json.ok) {
        if (json.code === 'slot_unavailable') {
          setSlot(null);
          setStep('when');
          setNotice(json.message);
          await load();
          return;
        }
        setError({ field: json.field, message: json.message || 'Something went wrong. Please try again.' });
        return;
      }
      setConfirmation({ reference: json.reference, startsAt: json.startsAt, email: form.email, emailSent: json.emailSent });
      setStep('done');
    } catch {
      setError({ message: 'We could not reach the booking system. Please check your connection and try again.' });
    } finally {
      setSubmitting(false);
      // A bot-check token works once. Get a fresh one for any retry.
      if (TURNSTILE_SITE_KEY) {
        setTurnstileToken(null);
        setWidgetKey((k) => k + 1);
      }
    }
  }

  // ── States before the picker ──────────────────────────────
  if (loading && mode === null) {
    return (
      <div className="py-20 text-center" role="status">
        <span className="section-label">Checking the diary…</span>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="py-16 text-center" role="alert">
        <p className="font-serif text-2xl text-ivory/70 mb-6 max-w-md mx-auto">{loadError}</p>
        <div className="flex flex-wrap gap-4 justify-center">
          <button type="button" onClick={() => void load()} className="btn-primary">
            Try again
          </button>
          <Link href="/contact" className="btn-dark">
            Send us a message
          </Link>
        </div>
      </div>
    );
  }

  if (mode === 'off' || (mode && days.length === 0 && step === 'when')) {
    return (
      <div className="py-16 text-center">
        <p className="font-serif text-3xl text-ivory mb-4">
          {mode === 'off' ? 'Online booking opens soon' : 'No times are free online right now'}
        </p>
        <p className="font-sans font-light text-ivory/60 max-w-md mx-auto leading-relaxed mb-8">
          Send us a message with the dates that suit you and we&apos;ll find a time together. You can also email{' '}
          <span className="text-champagne select-all">{siteConfig.email}</span>.
        </p>
        <Link href="/contact" className="btn-primary">
          Send us a message
        </Link>
      </div>
    );
  }

  // ── Done ──────────────────────────────────────────────────
  if (step === 'done' && confirmation) {
    return (
      <div>
        <StepMarker step="done" />
        <div className="py-6" role="status">
          <span className="section-label block mb-4">You&apos;re booked in</span>
          <p className="font-serif text-4xl md:text-5xl text-ivory leading-tight mb-6">{slotLong(confirmation.startsAt)}</p>
          <p className="font-sans font-light text-ivory/60 leading-relaxed max-w-lg mb-2">
            {siteConfig.name}, {siteConfig.address.street}, {siteConfig.address.city}, {siteConfig.address.county}.
          </p>
          <p className="font-sans font-light text-ivory/60 leading-relaxed max-w-lg mb-8">
            {confirmation.emailSent
              ? `We've emailed a confirmation and calendar invite to ${confirmation.email}.`
              : `Your appointment is in our diary. We'll email ${confirmation.email} to confirm.`}{' '}
            To change or cancel, reply to that email or contact {siteConfig.email}.
          </p>
          <p className="text-xs tracking-widest uppercase font-light text-ivory/40">Reference {confirmation.reference}</p>
        </div>
      </div>
    );
  }

  // ── Details ───────────────────────────────────────────────
  if (step === 'details' && slot) {
    const fieldError = (name: string) =>
      error?.field === name ? (
        <p id={`err-${name}`} className="mt-2 text-xs font-light text-red-300">
          {error.message}
        </p>
      ) : null;
    const describedBy = (name: string) => (error?.field === name ? `err-${name}` : undefined);

    return (
      <form onSubmit={submit} noValidate={false}>
        <StepMarker step="details" />
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-ivory/10 pb-6 mb-8">
          <div>
            <span className="section-label block mb-2">Your appointment</span>
            <p className="font-serif text-2xl md:text-3xl text-ivory">{slotLong(slot.startsAt)}</p>
          </div>
          <button
            type="button"
            onClick={() => setStep('when')}
            className="text-xs tracking-widest uppercase font-light text-champagne hover:text-champagne-light"
          >
            Change time
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-7">
          <div className="sm:col-span-2">
            <label htmlFor="bk-name" className={labelClass}>
              Full name *
            </label>
            <input id="bk-name" required minLength={2} maxLength={120} autoComplete="name" value={form.name} onChange={set('name')} className={inputClass} aria-describedby={describedBy('name')} />
            {fieldError('name')}
          </div>
          <div>
            <label htmlFor="bk-email" className={labelClass}>
              Email *
            </label>
            <input id="bk-email" type="email" required maxLength={254} autoComplete="email" value={form.email} onChange={set('email')} className={inputClass} placeholder="you@example.com" aria-describedby={describedBy('email')} />
            {fieldError('email')}
          </div>
          <div>
            <label htmlFor="bk-phone" className={labelClass}>
              Phone *
            </label>
            <input id="bk-phone" type="tel" required maxLength={40} autoComplete="tel" value={form.phone} onChange={set('phone')} className={inputClass} placeholder="+353 …" aria-describedby={describedBy('phone')} />
            {fieldError('phone')}
          </div>
          <div>
            <label htmlFor="bk-wedding" className={labelClass}>
              Wedding date
            </label>
            <input id="bk-wedding" type="date" min={today} value={form.weddingDate} onChange={set('weddingDate')} className={`${inputClass} [color-scheme:dark]`} aria-describedby={describedBy('weddingDate')} />
            <p className="mt-2 text-xs font-light text-ivory/40">Leave blank if it isn&apos;t set yet.</p>
            {fieldError('weddingDate')}
          </div>
          <div>
            <label htmlFor="bk-guests" className={labelClass}>
              Guests coming with you
            </label>
            <select id="bk-guests" value={form.guests} onChange={set('guests')} className={`${inputClass} cursor-pointer [&>option]:bg-charcoal-dark`} aria-describedby={describedBy('guests')}>
              <option value="0">Just me</option>
              {Array.from({ length: bookingSettings.maxGuests }, (_, i) => i + 1).map((n) => (
                <option key={n} value={String(n)}>
                  {n} guest{n === 1 ? '' : 's'}
                </option>
              ))}
            </select>
            {fieldError('guests')}
          </div>
          <div className="sm:col-span-2">
            <span className={labelClass} id="bk-budget-label">
              Budget for your gown
            </span>
            <div role="radiogroup" aria-labelledby="bk-budget-label" className="flex flex-wrap gap-2">
              {BUDGET_BANDS.map((band) => {
                const active = form.budget === band;
                return (
                  <button
                    key={band}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setForm((f) => ({ ...f, budget: active ? '' : band }))}
                    className={`px-4 py-2 border text-sm font-light transition-colors ${
                      active ? 'border-champagne text-champagne bg-champagne/10' : 'border-ivory/20 text-ivory/70 hover:border-champagne/60'
                    }`}
                  >
                    {band}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs font-light text-ivory/40">Optional. It helps us prepare gowns for you.</p>
            {fieldError('budget')}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="bk-notes" className={labelClass}>
              Anything we should know
            </label>
            <textarea id="bk-notes" rows={3} maxLength={1000} value={form.notes} onChange={set('notes')} className={`${inputClass} resize-none`} placeholder="Styles you love, designers you'd like to try, the venue…" />
          </div>
        </div>

        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={form.website} onChange={set('website')} />

        {TURNSTILE_SITE_KEY && <TurnstileWidget key={widgetKey} siteKey={TURNSTILE_SITE_KEY} onToken={setTurnstileToken} />}

        {error && !error.field && (
          <p className="mt-8 text-sm font-light text-red-300" role="alert">
            {error.message} You can also email <span className="select-all">{siteConfig.email}</span>.
          </p>
        )}

        <div className="mt-10 flex flex-col sm:flex-row sm:items-center gap-6">
          <button type="submit" disabled={submitting || Boolean(TURNSTILE_SITE_KEY && !turnstileToken)} className="btn-filled disabled:opacity-50">
            {submitting ? 'Booking…' : 'Confirm booking'}
          </button>
          <p className="text-xs font-light text-ivory/40 max-w-sm leading-relaxed">
            We use your details only to manage your appointment. See our{' '}
            <Link href="/privacy-policy" className="underline hover:text-champagne">
              privacy policy
            </Link>
            .
          </p>
        </div>
      </form>
    );
  }

  // ── Date & time ───────────────────────────────────────────
  return (
    <div>
      <StepMarker step="when" />
      {mode === 'demo' && (
        <p className="mb-6 text-xs font-light text-champagne border border-champagne/30 px-4 py-3">
          Demo mode: times are made up and bookings are not saved or emailed.
        </p>
      )}
      {notice && (
        <p className="mb-6 text-sm font-light text-ivory border border-champagne/40 px-4 py-3" role="alert">
          {notice}
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,16rem)] gap-10">
        <div>
          <div className="flex items-center justify-between mb-6">
            <button
              type="button"
              onClick={() => month && setMonth(shiftMonth(month, -1))}
              disabled={!month || !firstMonth || month <= firstMonth}
              className="w-10 h-10 border border-ivory/15 text-ivory/70 hover:border-champagne hover:text-champagne disabled:opacity-20 disabled:hover:border-ivory/15 disabled:hover:text-ivory/70"
              aria-label="Previous month"
            >
              ←
            </button>
            <h3 className="font-serif text-2xl text-ivory" aria-live="polite">
              {month ? monthTitle(month) : ''}
            </h3>
            <button
              type="button"
              onClick={() => month && setMonth(shiftMonth(month, 1))}
              disabled={!month || !lastMonth || month >= lastMonth}
              className="w-10 h-10 border border-ivory/15 text-ivory/70 hover:border-champagne hover:text-champagne disabled:opacity-20 disabled:hover:border-ivory/15 disabled:hover:text-ivory/70"
              aria-label="Next month"
            >
              →
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center" role="grid" aria-label="Choose a date">
            {WEEKDAYS.map((w) => (
              <div key={w} className="pb-2 text-[10px] tracking-widest uppercase font-light text-ivory/40" role="columnheader">
                {w}
              </div>
            ))}
            {grid.map((ymd, i) => {
              if (!ymd) return <div key={`blank-${i}`} aria-hidden="true" />;
              const day = byDate.get(ymd);
              const open = Boolean(day && day.slots.length);
              const active = ymd === date;
              return (
                <button
                  key={ymd}
                  type="button"
                  disabled={!open}
                  onClick={() => {
                    setDate(ymd);
                    setSlot(null);
                    setNotice('');
                  }}
                  aria-pressed={active}
                  aria-label={`${longDate(ymd)}${open ? `, ${day!.slots.length} time${day!.slots.length === 1 ? '' : 's'} free` : ', unavailable'}`}
                  className={`aspect-square flex flex-col items-center justify-center text-sm transition-colors ${
                    active
                      ? 'bg-champagne text-charcoal-dark'
                      : open
                      ? 'border border-ivory/15 text-ivory hover:border-champagne hover:text-champagne'
                      : 'text-ivory/20 cursor-default'
                  }`}
                >
                  <span className="font-serif text-lg leading-none">{Number(ymd.slice(8))}</span>
                  {open && !active && <span className="mt-1 w-1 h-1 bg-champagne" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <span className="section-label block mb-4">Times</span>
          {selectedDay ? (
            <>
              <p className="font-serif text-xl text-ivory mb-5">{longDate(selectedDay.date)}</p>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={`Times on ${longDate(selectedDay.date)}`}>
                {selectedDay.slots.map((s) => {
                  const active = slot?.startsAt === s.startsAt;
                  return (
                    <button
                      key={s.startsAt}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setSlot(s)}
                      className={`py-3 border text-sm font-light tabular-nums transition-colors ${
                        active ? 'border-champagne bg-champagne text-charcoal-dark' : 'border-ivory/20 text-ivory hover:border-champagne hover:text-champagne'
                      }`}
                    >
                      {s.time}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                disabled={!slot}
                onClick={() => {
                  setError(null);
                  setStep('details');
                }}
                className="btn-filled w-full mt-8 disabled:opacity-30"
              >
                Continue
              </button>
            </>
          ) : (
            <p className="font-sans font-light text-sm text-ivory/50 leading-relaxed">
              Pick a highlighted date to see the free times. Appointments last{' '}
              {bookingSettings.appointmentMinutes % 60 === 0
                ? `${bookingSettings.appointmentMinutes / 60} hours`
                : `about ${Math.round(bookingSettings.appointmentMinutes / 15) * 15} minutes`}
              .
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
