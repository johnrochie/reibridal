import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import BookingSection from '@/components/booking/BookingSection';

export const metadata: Metadata = pageMetadata({
  title: 'Book a Bridal Appointment',
  description:
    'Request a private bridal appointment at REI Bridal, a luxury wedding dress boutique in Killorglin, Co. Kerry.',
  path: '/booking',
});

export default function BookingPage() {
  return (
    <>
      <section className="pt-40 pb-20 px-6 lg:px-12 bg-charcoal">
        <div className="max-w-8xl mx-auto">
          <span className="section-label mb-4 block">Private Appointments</span>
          <h1 className="section-title text-ivory">Book a Bridal Appointment</h1>
          <span className="block w-16 h-px bg-champagne mt-6" />
        </div>
      </section>

      <section className="py-20 px-6 lg:px-12 bg-charcoal-dark" id="booking">
        <div className="max-w-6xl mx-auto">
          <p className="font-sans font-light text-ivory/50 leading-relaxed max-w-md mb-12">
            Choose a date and time for a private appointment. You&apos;ll get a confirmation by email straight away.
          </p>
          <BookingSection />
        </div>
      </section>
    </>
  );
}
