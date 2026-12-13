import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import Image from 'next/image';
import Link from 'next/link';
import { siteConfig } from '@/lib/config';

export const metadata: Metadata = {
  ...pageMetadata({
    title: 'Our Services',
    description:
      'Services at REI Bridal, Killorglin, Co. Kerry.',
    path: '/services',
  }),
  robots: { index: false, follow: true },
};

const services = [
  {
    num: '01',
    title: 'Private Bridal Appointments',
    description:
      'Every appointment at REI Bridal is completely private, with only one appointment in the boutique at a time. Arrive to a glass of prosecco, with tea or coffee if you prefer, and take your time exploring the collection with our team.',
    features: [
      'One private appointment at a time',
      'Complimentary prosecco on arrival, with tea and coffee available',
      'About an hour and a half to explore the collection',
      'A relaxed, pressure-free environment',
    ],
    image: 'https://images.unsplash.com/photo-1520854221256-17451cc331bf?w=1000&q=80',
    cta: { label: 'Book an Appointment', href: siteConfig.appointmentUrl },
  },
  {
    num: '02',
    title: 'Alterations',
    description:
      'While we don\'t provide alterations in-house, we work closely with trusted local specialists who understand the care and attention your bridal gown deserves. We\'ll happily share their details during your appointment so you can arrange fittings directly and at a time that suits you.',
    features: [
      'Trusted local alteration specialists',
      'Details shared at your appointment',
      'Fittings arranged directly, to your own schedule',
    ],
    image: 'https://images.unsplash.com/photo-1594938298603-c8148c4b2399?w=1000&q=80',
    cta: { label: 'Contact Us', href: '/contact' },
  },
  {
    num: '03',
    title: 'Made for the Bride',
    description:
      'Our bridal gowns are available in a range of sizes, with each gown ordered especially for the bride. During your appointment, you\'ll be able to explore our sample collection, which is primarily available in sizes 10 to 14, alongside a limited selection of other sizes. Our team will be happy to guide you through the options and help you find your perfect gown.',
    features: [
      'Every gown made to order for you',
      'Sample collection mainly in sizes 10 to 14',
      'A limited selection of other sample sizes',
      'Ordered in a size to suit you',
    ],
    image: 'https://images.unsplash.com/photo-1519741497674-611481863552?w=1000&q=80',
    cta: { label: 'Book an Appointment', href: siteConfig.appointmentUrl },
  },
];

export default function ServicesPage() {
  return (
    <>
      {/* Hero */}
      <section className="relative pt-40 pb-20 px-6 lg:px-12 bg-charcoal overflow-hidden">
        <div
          className="absolute inset-0 opacity-10"
          style={{ backgroundImage: 'radial-gradient(ellipse at 60% 40%, #c9b882, transparent 55%)' }}
        />
        <div className="relative max-w-8xl mx-auto">
          <span className="section-label mb-4 block">Everything You Need</span>
          <h1 className="section-title text-ivory">Our Services</h1>
          <span className="block w-16 h-px bg-champagne mt-6 mb-8" />
          <p className="font-sans font-light text-ivory/50 max-w-lg leading-relaxed">
            From your first appointment to your final fitting, we take care of everything.
            This is the REI Bridal experience.
          </p>
        </div>
      </section>

      {/* Services */}
      {services.map((service, i) => (
        <section
          key={service.num}
          className={`grid grid-cols-1 lg:grid-cols-2 min-h-[80vh] ${
            i % 2 === 0 ? '' : 'bg-charcoal-dark'
          }`}
        >
          {/* Image */}
          <div
            className={`relative min-h-[50vh] lg:min-h-full overflow-hidden bg-charcoal-light ${
              i % 2 === 1 ? 'lg:order-2' : ''
            }`}
          >
            <Image
              src={service.image}
              alt={service.title}
              fill
              className="object-cover"
              sizes="(max-width: 1024px) 100vw, 50vw"
            />
            <div className="absolute inset-0 bg-charcoal-deep/10" />
          </div>

          {/* Content */}
          <div
            className={`flex items-center px-8 py-20 lg:px-16 xl:px-24 ${
              i % 2 === 1 ? 'lg:order-1 bg-charcoal-dark' : 'bg-charcoal-deep'
            }`}
          >
            <div className="max-w-lg w-full">
              <span className="font-serif text-7xl text-champagne/20 font-light leading-none block mb-2">
                {service.num}
              </span>
              <span className="section-label mb-4 block">Our Service</span>
              <h2 className="font-serif text-4xl md:text-5xl text-ivory leading-tight mb-6">
                {service.title}
              </h2>
              <span className="block w-12 h-px bg-champagne mb-8" />
              <p className="font-sans font-light text-ivory/60 leading-relaxed mb-8">
                {service.description}
              </p>
              <ul className="space-y-3 mb-10">
                {service.features.map((f) => (
                  <li
                    key={f}
                    className="flex items-start gap-3 text-sm font-light text-ivory/60"
                  >
                    <span className="w-3 h-px bg-champagne mt-2.5 flex-shrink-0 block" />
                    {f}
                  </li>
                ))}
              </ul>
              <Link href={service.cta.href} className="btn-dark">
                {service.cta.label}
              </Link>
            </div>
          </div>
        </section>
      ))}

      {/* Pricing note */}
      <section className="py-20 px-6 lg:px-12 bg-charcoal text-center">
        <div className="max-w-2xl mx-auto">
          <span className="section-label mb-6 block">Booking &amp; Pricing</span>
          <h2 className="font-serif text-4xl md:text-5xl text-ivory mb-6">Reserving Your Appointment</h2>
          <span className="deco-line" />
          <p className="font-sans font-light text-ivory/50 max-w-md mx-auto mb-4 leading-relaxed">
            A deposit of <span className="text-champagne">&euro;35</span> secures your appointment. It is refunded if you
            cancel at least 48 hours beforehand, and taken off the price of your gown if you buy one.
          </p>
          <p className="font-sans font-light text-ivory/40 text-sm max-w-md mx-auto mb-10 leading-relaxed">
            Prices are discussed openly and without pressure during your appointment.
          </p>
          <Link href={siteConfig.appointmentUrl} className="btn-primary">
            Book Your Appointment
          </Link>
        </div>
      </section>

      {/* FAQ taster */}
      <section className="py-20 px-6 lg:px-12 bg-charcoal-dark">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="font-serif text-4xl text-ivory mb-4">Have Questions?</h2>
          <p className="font-sans font-light text-ivory/50 mb-8 max-w-md mx-auto leading-relaxed">
            Find answers to the most common questions about appointments, gowns, and timelines.
          </p>
          <Link href="/contact#faq" className="btn-dark">
            Read Our FAQs
          </Link>
        </div>
      </section>
    </>
  );
}
