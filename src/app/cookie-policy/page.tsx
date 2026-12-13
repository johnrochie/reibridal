import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import Link from 'next/link';
import { siteConfig } from '@/lib/config';
import { analyticsEnabled } from '@/lib/analytics';

export const metadata: Metadata = {
  ...pageMetadata({
    title: 'Cookie Policy',
    description:
      'Cookie Policy for REI Bridal: what cookies we use and how to manage them.',
    path: '/cookie-policy',
  }),
  robots: { index: false, follow: false },
};

export default function CookiePolicyPage() {
  const cookieTypes = [
    {
      name: 'Strictly Necessary',
      required: true,
      description:
        'These are essential for the website to work. We store a note of your choice on the cookie notice in your browser\u2019s local storage so we do not ask you again on every page. It stays on your device until you clear your browser data.',
      examples: 'rei-cookie-consent (browser local storage)',
    },
    {
      name: 'Security and spam protection',
      required: true,
      description:
        'Our booking form uses Cloudflare Turnstile to check that a request comes from a person and not an automated program. It runs in your browser while you use the form and may use cookies or similar technology for that purpose only. It is not used for advertising or tracking you across sites.',
      examples: 'Cloudflare Turnstile (booking form only)',
    },
    analyticsEnabled
      ? {
          name: 'Analytics',
          required: false,
          description:
            'With your permission, we use Google Analytics to count visitors and see which pages are used, so we can improve the website. It sets cookies on your device and sends information such as your IP address (shortened), device and pages visited to Google. We only load it after you click Accept, and you can withdraw consent at any time using Cookie Settings in the footer. Cookies last up to 2 years.',
          examples: 'Google Analytics (_ga, _ga_*)',
        }
      : {
          name: 'Analytics',
          required: false,
          description:
            'We do not currently use analytics cookies or any tool that measures how visitors use the site. If that changes we will update this page and ask for your consent first.',
          examples: 'None currently active',
        },
    {
      name: 'Marketing',
      required: false,
      description:
        'We do not use advertising or marketing cookies. Our links to Instagram, Facebook and Pinterest are ordinary links. Those services only set their own cookies if you visit them.',
      examples: 'None currently active',
    },
  ];

  return (
    <>
      <section className="pt-40 pb-16 px-6 lg:px-12 bg-charcoal">
        <div className="max-w-4xl mx-auto">
          <span className="section-label mb-4 block">Legal</span>
          <h1 className="section-title text-ivory">Cookie Policy</h1>
          <span className="block w-16 h-px bg-champagne mt-6" />
        </div>
      </section>

      <section className="py-16 px-6 lg:px-12 bg-charcoal-deep">
        <div className="max-w-4xl mx-auto">
          <p className="text-sm font-light text-ivory/50 mb-12">
            Last updated: December 2026
          </p>

          <div className="mb-12">
            <h2 className="font-serif text-2xl text-ivory mb-4">What Are Cookies?</h2>
            <p className="font-sans font-light text-ivory/60 leading-relaxed text-sm">
              Cookies are small text files placed on your device when you visit a website. They are widely
              used to make websites work, or to work more efficiently, and to provide information to
              website owners. This policy explains how REI Bridal uses cookies on{' '}
              <strong className="font-normal text-ivory">{siteConfig.url}</strong>.
            </p>
          </div>

          <div className="mb-12">
            <h2 className="font-serif text-2xl text-ivory mb-6">Cookies We Use</h2>
            <div className="space-y-6">
              {cookieTypes.map((type) => (
                <div key={type.name} className="border border-ivory/10 p-6">
                  <div className="flex items-start justify-between mb-3">
                    <h3 className="font-serif text-xl text-ivory">{type.name}</h3>
                    <span className={`text-[10px] tracking-widest uppercase font-light px-3 py-1 ${
                      type.required
                        ? 'bg-charcoal text-ivory'
                        : 'bg-charcoal-light text-ivory/50'
                    }`}>
                      {type.required ? 'Always Active' : 'Optional'}
                    </span>
                  </div>
                  <p className="font-sans font-light text-ivory/60 text-sm leading-relaxed mb-3">
                    {type.description}
                  </p>
                  <p className="text-xs font-light text-ivory/40">
                    <span className="text-champagne">Examples:</span> {type.examples}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="mb-12">
            <h2 className="font-serif text-2xl text-ivory mb-4">Managing Your Cookies</h2>
            <p className="font-sans font-light text-ivory/60 leading-relaxed text-sm mb-4">
              When you first visit, a short notice explains how we use cookies. {analyticsEnabled
                ? 'Analytics cookies are off until you accept them. You can change your choice at any time using Cookie Settings in the footer of every page.'
                : 'Because we only use the essential items above, there is nothing optional to switch on.'}
            </p>
            <p className="font-sans font-light text-ivory/60 leading-relaxed text-sm">
              You can also control cookies through your browser settings. Most browsers allow you to
              refuse cookies or delete existing ones. Please note that disabling cookies may affect
              the functionality of this website. For guidance on managing cookies in your browser, visit{' '}
              <a
                href="https://www.aboutcookies.org"
                target="_blank"
                rel="noopener noreferrer"
                className="text-champagne hover:text-champagne-dark transition-colors"
              >
                aboutcookies.org
              </a>.
            </p>
          </div>

          <div className="mb-12">
            <h2 className="font-serif text-2xl text-ivory mb-4">Third-Party Cookies</h2>
            <p className="font-sans font-light text-ivory/60 leading-relaxed text-sm">
              Some of our pages may include content from third-party services (such as the Cloudflare
              spam check on our booking form). These services may set their own cookies, which are subject to
              their respective privacy policies. We have no control over these cookies.
            </p>
          </div>

          <div className="mb-12">
            <h2 className="font-serif text-2xl text-ivory mb-4">Contact Us</h2>
            <p className="font-sans font-light text-ivory/60 leading-relaxed text-sm">
              If you have any questions about our use of cookies, please contact us at{' '}
              <a
                href={`mailto:${siteConfig.email}`}
                className="text-champagne hover:text-champagne-dark transition-colors"
              >
                {siteConfig.email}
              </a>. For more information about how we handle your personal data, please read our{' '}
              <Link href="/privacy-policy" className="text-champagne hover:text-champagne-dark transition-colors">
                Privacy Policy
              </Link>.
            </p>
          </div>

          <div className="border-t border-ivory/10 pt-12">
            <Link href="/" className="nav-link text-champagne hover:text-champagne-dark">
              ← Back to Home
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
