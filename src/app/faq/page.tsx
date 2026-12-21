import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import { faqItems, faqSections } from '@/lib/faq';
import { FAQPageSchema } from '@/components/seo/FAQPageSchema';
import ComingSoonEnquiry from '@/components/ui/ComingSoonEnquiry';

export const metadata: Metadata = pageMetadata({
  title: 'FAQ',
  description:
    'Frequently asked questions about visiting REI Bridal in Killorglin, Co. Kerry: appointments, visiting the boutique, orders and fittings.',
  path: '/faq',
});

export default function FaqPage() {
  return (
    <>
      <FAQPageSchema faqs={faqItems} />

      <section className="pt-40 pb-20 px-6 lg:px-12 bg-charcoal">
        <div className="max-w-8xl mx-auto">
          <span className="section-label mb-4 block">Help</span>
          <h1 className="section-title text-ivory">FAQ</h1>
          <span className="block w-16 h-px bg-champagne mt-6" />
        </div>
      </section>

      <section className="py-20 px-6 lg:px-12 bg-charcoal-deep">
        <div className="max-w-4xl mx-auto space-y-16">
          {faqSections.map((section) => (
            <div key={section.heading}>
              <h2 className="font-serif text-3xl md:text-4xl text-ivory mb-8">{section.heading}</h2>
              <div className="divide-y divide-champagne/10 border-y border-champagne/10">
                {section.items.map((item) => (
                  <details key={item.question} className="group py-5">
                    <summary className="flex cursor-pointer list-none items-start justify-between gap-6 font-serif text-xl md:text-2xl text-ivory leading-snug [&::-webkit-details-marker]:hidden">
                      <span>{item.question}</span>
                      <span
                        aria-hidden="true"
                        className="mt-1 shrink-0 text-champagne text-lg leading-none transition-transform duration-300 group-open:rotate-45"
                      >
                        +
                      </span>
                    </summary>
                    <p className="mt-4 max-w-3xl font-sans font-light text-ivory/50 leading-relaxed">
                      {item.answer}
                    </p>
                  </details>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <ComingSoonEnquiry />
    </>
  );
}
