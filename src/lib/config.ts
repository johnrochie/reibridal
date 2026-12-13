export const siteConfig = {
  name: 'REI Bridal',
  tagline: 'Luxury Bridal Boutique, Killorglin, Co. Kerry',
  description:
    'REI Bridal is a luxury bridal boutique in Killorglin, Co. Kerry. Book a private appointment to view the collection.',
  url: 'https://www.reibridal.ie',
  /** Sole trader trading as REI Bridal. Not VAT registered. */
  legal: {
    tradingName: 'REI Bridal',
    croNumber: '782760',
  },
  email: 'info@reibridal.ie',
  /** Leave blank until confirmed — empty values are hidden on the site and in structured data. */
  phone: '',
  address: {
    street: 'Upper Bridge Street',
    city: 'Killorglin',
    county: 'Co. Kerry',
    country: 'Ireland',
    /** Eircode (confirmed by the owners). */
    postcode: 'V93 PN34',
  },
  /** Map coordinates for structured data — set once the exact shopfront location is confirmed. */
  geo: null as { lat: number; lng: number } | null,
  social: {
    instagram: 'https://www.instagram.com/reibridal',
    facebook: 'https://www.facebook.com/reibridal',
    pinterest: 'https://www.pinterest.ie/reibridal',
  },
  openingHours: [
    { day: 'Tuesday – Saturday', hours: '10:00 – 18:00' },
    { day: 'Sunday', hours: 'By special request' },
    { day: 'Monday', hours: 'Closed' },
  ],
  appointmentUrl: '/booking',
  /**
   * Working title for the experience page. Change here — Header and Footer read this.
   * Do not hardcode the label in components.
   */
  experienceNavLabel: 'Experience',
};

export const TBD_COPY = {
  brandStory: 'Brand story to be confirmed.',
  section: 'Content to be confirmed.',
  pageIntro: 'This page is being prepared. Details will appear once they are confirmed.',
};

export function getMainNav() {
  return [
    { label: 'Home', href: '/' },
    { label: 'About', href: '/about' },
    { label: siteConfig.experienceNavLabel, href: '/experience' },
    { label: 'Designers', href: '/designers' },
    { label: 'FAQ', href: '/faq' },
    { label: 'Contact Us', href: '/contact' },
    { label: 'Book an Appointment', href: '/booking' },
  ];
}

export const defaultMeta = {
  title: `${siteConfig.name} | ${siteConfig.tagline}`,
  description: siteConfig.description,
  openGraph: {
    type: 'website',
    locale: 'en_IE',
    url: siteConfig.url,
    siteName: siteConfig.name,
  },
  twitter: {
    card: 'summary_large_image',
    site: '@reibridal',
  },
};
