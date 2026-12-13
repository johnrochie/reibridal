import Link from 'next/link';
import { siteConfig } from '@/lib/config';
import BookingForm from './BookingForm';

/**
 * Booking page body: the REI Bridal booking form, with the shop's confirmed
 * details beside it. Only confirmed facts go in the side panel.
 */
export default function BookingSection() {
  return (
    <div className="bg-charcoal-dark border border-ivory/10">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
        <aside className="order-2 lg:order-1 bg-charcoal p-8 md:p-10 flex flex-col gap-8">
          <div>
            <span className="section-label mb-3 block">The boutique</span>
            <address className="not-italic font-sans font-light text-ivory/70 text-sm leading-relaxed">
              {siteConfig.name}
              <br />
              {siteConfig.address.street}
              <br />
              {siteConfig.address.city}, {siteConfig.address.county}
              {siteConfig.address.postcode && (
                <>
                  <br />
                  {siteConfig.address.postcode}
                </>
              )}
            </address>
          </div>
          <div>
            <span className="section-label mb-3 block">Opening hours</span>
            <dl className="font-sans font-light text-sm text-ivory/70 space-y-2">
              {siteConfig.openingHours.map((row) => (
                <div key={row.day}>
                  <dt className="text-ivory/40 text-xs tracking-widest uppercase">{row.day}</dt>
                  <dd>{row.hours}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="mt-auto">
            <p className="font-sans font-light text-sm text-ivory/50 leading-relaxed mb-3">
              Can&apos;t see a time that suits?
            </p>
            <Link href="/contact" className="text-xs tracking-widest uppercase font-light text-champagne hover:text-champagne-light">
              Send us a message →
            </Link>
          </div>
        </aside>
        <div className="order-1 lg:order-2 p-6 sm:p-8 md:p-12 min-w-0">
          <BookingForm />
        </div>
      </div>
    </div>
  );
}
