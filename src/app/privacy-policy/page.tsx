import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import Link from 'next/link';
import { siteConfig } from '@/lib/config';
import { analyticsEnabled } from '@/lib/analytics';

export const metadata: Metadata = {
  ...pageMetadata({
    title: 'Privacy Policy',
    description:
      'How REI Bridal collects, uses and protects your personal data when you visit our website, book an appointment or contact us.',
    path: '/privacy-policy',
  }),
  // Keep out of search until the owners have reviewed the wording.
  robots: { index: false, follow: false },
};

const linkClass = 'text-champagne hover:text-champagne-dark transition-colors';

export default function PrivacyPolicyPage() {
  return (
    <>
      <section className="pt-40 pb-16 px-6 lg:px-12 bg-charcoal">
        <div className="max-w-4xl mx-auto">
          <span className="section-label mb-4 block">Legal</span>
          <h1 className="section-title text-ivory">Privacy Policy</h1>
          <span className="block w-16 h-px bg-champagne mt-6" />
        </div>
      </section>

      <section className="py-16 px-6 lg:px-12 bg-charcoal-deep">
        <div className="max-w-4xl mx-auto prose-legal">
          <p className="text-sm font-light text-ivory/50 mb-12">Last updated: December 2026</p>

          <LegalSection title="About this policy">
            <p>
              REI Bridal (&ldquo;we&rdquo;, &ldquo;us&rdquo;, &ldquo;our&rdquo;) is a bridal boutique at{' '}
              {siteConfig.address.street}, {siteConfig.address.city}, {siteConfig.address.county}
              {siteConfig.address.postcode ? `, ${siteConfig.address.postcode}` : ''}, Ireland. We trade as a sole trader under the registered business name REI Bridal
              (CRO no. {siteConfig.legal.croNumber}), and we are the data controller for the personal data described in this policy.
            </p>
            <p className="mt-4">
              This policy explains what personal data we collect through this website, why we collect it, who we
              share it with and what your rights are. It applies to this website only. It should be read together
              with our{' '}
              <Link href="/cookie-policy" className={linkClass}>
                Cookie Policy
              </Link>{' '}
              and{' '}
              <Link href="/terms" className={linkClass}>
                Terms &amp; Conditions
              </Link>
              .
            </p>
            <p className="mt-4">
              Questions about your data? Email{' '}
              <a href={`mailto:${siteConfig.email}`} className={linkClass}>
                {siteConfig.email}
              </a>
              . We follow the EU General Data Protection Regulation (GDPR) and the Irish Data Protection Act 2018.
            </p>
          </LegalSection>

          <LegalSection title="What personal data is">
            <p>
              Personal data is any information that identifies you, or could identify you when combined with other
              information. We do not knowingly collect special category data (such as health information) or data
              about criminal offences.
            </p>
          </LegalSection>

          <LegalSection title="What we collect, and why">
            <p>We collect only what we need for each purpose:</p>
            <Table
              head={['Why we use it', 'What we collect', 'Our legal basis']}
              rows={[
                [
                  'To book and manage your appointment',
                  'Name, email, phone number, wedding date, the time you choose and any message you send',
                  'Contract: taking steps at your request to provide the appointment',
                ],
                [
                  'To take and refund your appointment deposit',
                  'Name, email, booking details and payment confirmation. Card details are handled by our payment provider and never reach us',
                  'Contract, and legal obligation for our accounting records',
                ],
                [
                  'To answer enquiries you send us',
                  'Name, email, phone number and your message',
                  'Legitimate interests (replying to you) or steps before a contract',
                ],
                [
                  'To keep the website secure and stop spam',
                  'IP address and technical data such as browser type, used by our spam check on the booking form',
                  'Legitimate interests (protecting our website and our customers)',
                ],
                [
                  'To make the website work',
                  'Technical data such as IP address, device and pages requested, held in server logs by our host',
                  'Legitimate interests',
                ],
                ...(analyticsEnabled
                  ? [
                      [
                        'To understand how the website is used',
                        'With your consent: pages visited, device and browser type, approximate location and a shortened IP address, collected through Google Analytics cookies',
                        'Consent, which you can withdraw at any time using Cookie Settings in the footer',
                      ],
                    ]
                  : []),
                [
                  'To remember your cookie choices',
                  'Your cookie preference, stored on your device',
                  'Legitimate interests (we need to remember your choice)',
                ],
                [
                  'To meet our legal duties',
                  'Records we must keep for tax, accounting or legal claims',
                  'Legal obligation',
                ],
              ]}
            />
            <p className="mt-6">
              We do not use your data for marketing unless you have asked to hear from us, and we do not sell your
              data.
            </p>
          </LegalSection>

          <LegalSection title="Where your data comes from">
            <p>
              Almost all of it comes from you, when you book an appointment, send us a message or visit the site.
              Technical data is collected automatically through your browser and our hosting provider. We do not buy
              data about you from anyone else.
            </p>
          </LegalSection>

          <LegalSection title="Who we share it with">
            <p>
              We share data only with the service providers who help us run the boutique and the website, and only
              as far as they need it to do that:
            </p>
            <ul className="mt-4 space-y-2 list-none pl-0">
              {[
                'Microsoft 365 (Outlook): our appointment calendar and email. Booking details are saved in our diary and sent to our shared mailbox and to you.',
                'Stripe: processes appointment deposits and any refunds.',
                'Cloudflare: provides the Turnstile spam check on our booking form.',
                'Vercel: hosts this website.',
                ...(analyticsEnabled
                  ? ['Google Analytics (Google): measures how the site is used, but only if you accept analytics cookies.']
                  : []),
                'Google Fonts: supplies the typefaces used on the site. Your browser requests them from Google, which receives your IP address.',
                'Professional advisers, insurers, the authorities or others where the law requires, or to protect our legal rights.',
                'A buyer of the business, if it were ever sold, who would use your data only as described here.',
              ].map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm font-light text-ivory/60">
                  <span className="w-3 h-px bg-champagne mt-2.5 flex-shrink-0 block" />
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-6">
              Each provider acts under its own data protection terms. Some are based outside the European Economic
              Area, including in the United States. Where that happens, your data is protected by an EU
              adequacy decision (for example, the EU&ndash;US Data Privacy Framework) or by standard contractual
              clauses approved by the European Commission.
            </p>
          </LegalSection>

          <LegalSection title="How long we keep your data">
            <p>We keep data only as long as we need it for the reason we collected it:</p>
            <ul className="mt-4 space-y-2 list-none pl-0">
              {[
                'Enquiries and appointment records: for up to 2 years after your appointment, or after your wedding date if you are a customer, in case you get back in touch.',
                'Payment and accounting records: for 6 years, as Irish tax law requires.',
                ...(analyticsEnabled ? ['Analytics data: Google Analytics keeps site usage data for 14 months, then deletes it.'] : []),
                'Server logs and spam-check data: for the short periods set by our providers.',
              ].map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm font-light text-ivory/60">
                  <span className="w-3 h-px bg-champagne mt-2.5 flex-shrink-0 block" />
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-6">
              When the time is up we delete the data or remove anything that identifies you. You can ask us to
              delete it sooner (see your rights below).
            </p>
          </LegalSection>

          <LegalSection title="How we protect your data">
            <p>
              The website is served over HTTPS. Access to bookings and enquiries is limited to the people at the
              boutique who need it, and our service providers are required to keep your data secure. If a breach
              ever put your rights at risk, we would tell you and the Data Protection Commission as the law
              requires.
            </p>
          </LegalSection>

          <LegalSection title="Cookies">
            <p>
              We use a small number of cookies and similar technologies. You can read what they do and change
              your choices in our{' '}
              <Link href="/cookie-policy" className={linkClass}>
                Cookie Policy
              </Link>
              .
            </p>
          </LegalSection>

          <LegalSection title="Links to other websites">
            <p>
              This site links to other websites, including Instagram, Facebook and Pinterest. We do not control
              them and this policy does not cover them. Please read their privacy notices.
            </p>
          </LegalSection>

          <LegalSection title="Your rights">
            <p>Under data protection law you have the right to:</p>
            <ul className="mt-4 space-y-2 list-none pl-0">
              {[
                'Be told how we use your data, as we do in this policy',
                'Access the personal data we hold about you',
                'Have inaccurate data corrected',
                'Have your data erased, in certain circumstances',
                'Restrict or object to how we use your data',
                'Receive your data in a portable, machine-readable format',
                'Withdraw consent at any time, where we rely on consent',
              ].map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm font-light text-ivory/60">
                  <span className="w-3 h-px bg-champagne mt-2.5 flex-shrink-0 block" />
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-6">
              To use any of these rights, email{' '}
              <a href={`mailto:${siteConfig.email}`} className={linkClass}>
                {siteConfig.email}
              </a>
              . We will reply within one month. We may need to confirm who you are first, and the service is free
              unless a request is clearly unfounded or excessive.
            </p>
            <p className="mt-4">
              If you are unhappy with how we have handled your data, please contact us first. You also have the
              right to complain to the{' '}
              <a href="https://www.dataprotection.ie" target="_blank" rel="noopener noreferrer" className={linkClass}>
                Data Protection Commission
              </a>
              , 21 Fitzwilliam Square South, Dublin 2, D02 RD28.
            </p>
          </LegalSection>

          <LegalSection title="Changes to this policy">
            <p>
              We may update this policy from time to time. The date at the top shows when it last changed. If the
              change matters to you, we will say so on the website.
            </p>
          </LegalSection>

          <div className="border-t border-ivory/10 pt-12 mt-12">
            <Link href="/" className="nav-link text-champagne hover:text-champagne-dark">
              ← Back to Home
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}

function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-12">
      <h2 className="font-serif text-2xl text-ivory mb-4">{title}</h2>
      <div className="font-sans font-light text-ivory/60 leading-relaxed text-sm">{children}</div>
    </div>
  );
}

function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full text-left text-sm font-light">
        <thead>
          <tr className="border-b border-ivory/20">
            {head.map((h) => (
              <th key={h} className="py-3 pr-4 font-normal text-ivory/80 align-bottom">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]} className="border-b border-ivory/10 align-top">
              {row.map((cell, i) => (
                <td key={i} className={`py-3 pr-4 ${i === 0 ? 'text-ivory/80' : 'text-ivory/60'}`}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
