export interface FaqItem {
  question: string;
  answer: string;
}

export interface FaqSection {
  heading: string;
  items: FaqItem[];
}

/** Approved FAQ copy. UI and FAQPage JSON-LD both read from this source. */
export const faqSections: FaqSection[] = [
  {
    heading: 'Appointments',
    items: [
      {
        question: 'Do I need to book an appointment?',
        answer:
          "Yes. REI Bridal is by appointment only, so we're not able to welcome walk-ins. Please book your appointment through our website. This lets us set aside time just for you, so you can enjoy a relaxed, personal experience with our team. We can't wait to welcome you.",
      },
      {
        question: 'Is there a deposit to book my appointment?',
        answer:
          "A €35 deposit secures your appointment. It's refunded if you cancel with at least 48 hours' notice, and forfeited if you cancel later than that or don't attend. If you choose your gown with us, the €35 comes off the price of your dress.",
      },
      {
        question: 'How long does a bridal appointment last?',
        answer:
          "Our bridal appointments last 90 minutes. That gives you plenty of time to explore our collections, try on different styles and enjoy the experience without feeling rushed. Our team will be with you throughout to offer advice, guidance and a little inspiration along the way, and we'll pour you a glass of prosecco on arrival.",
      },
      {
        question: 'How many guests can I bring?',
        answer:
          'We recommend bringing 3–4 guests to share this special moment with you. Having your closest family or friends by your side makes finding your dress even more memorable, and a smaller group keeps the atmosphere relaxed and intimate.',
      },
      {
        question: 'Can I bring children to my appointment?',
        answer:
          "We gently discourage bringing children to your appointment, as they need to be supervised at all times and can be a distraction during your time with us. If it's necessary to bring little ones along, please bring someone with you to look after them so you can relax and enjoy your appointment.",
      },
      {
        question: 'What should I bring to my appointment?',
        answer:
          "We suggest wearing nude or seamless underwear, and bringing along any shoes or accessories you'd like to include in your wedding-day look. Most importantly, bring an open mind — you might be surprised by the styles you fall in love with.",
      },
      {
        question: 'Do I need to know what style I want before my appointment?',
        answer:
          "Not at all. Whether you arrive with a Pinterest board full of ideas or just a feeling for what you'd like, we're here to help. We'll take the time to understand your vision, explore different styles with you and guide you towards a gown that makes you feel truly beautiful.",
      },
    ],
  },
  {
    heading: 'The gowns',
    items: [
      {
        question: 'Which designers do you stock?',
        answer:
          'Our collection includes gowns by Caroline Takvorian, the Parisian designer known for confident, understated bridal wear. You can see the designers we carry on our Designers page.',
      },
      {
        question: 'Is every gown on your website available in the boutique?',
        answer:
          "If you've spotted a dress from one of our designers that isn't on our website, just let us know — we can look into getting it in as a sample for you to try. We'll also be hosting trunk shows in the future, so keep an eye on our website and social media for news.",
      },
      {
        question: 'What sizes are your gowns available in?',
        answer:
          'Each gown is ordered especially for you, in your size. Our sample collection is mainly in sizes 10 to 14, along with a limited selection of other sizes, and our team uses gentle clamps, fasteners and temporary adjustments so brides of all sizes can try gowns on comfortably and get a real feel for the fit.',
      },
      {
        question: 'What is the price range of your wedding dresses?',
        answer:
          "Our bridal collections include beautiful gowns at a range of price points. If you'd like to talk about your budget before your appointment, just get in touch and we'll happily help you explore the collections.",
      },
    ],
  },
  {
    heading: 'Orders and fittings',
    items: [
      {
        question: 'When should I start shopping for my wedding dress?',
        answer:
          "We recommend starting your bridal journey around 9–12 months before your wedding day. That allows plenty of time to explore our collections, order your gown and arrange any alterations. If your wedding is sooner, please don't worry — rush orders are available for an additional fee, so get in touch and we'll talk you through the options.",
      },
      {
        question: 'Do you have ready-to-wear gowns?',
        answer:
          "We don't offer ready-to-wear gowns at the moment. Every gown is ordered especially for you. If you're short on time, rush orders are available for an additional fee.",
      },
      {
        question: "What happens once I've found my dream dress?",
        answer:
          "Once you've found the one, we'll guide you through the next steps, from confirming your gown and placing your order to keeping you updated as it makes its way to you. A 50% non-refundable deposit is needed to place your gown order, and we'll explain everything in detail during your appointment.",
      },
      {
        question: 'Do you offer alterations?',
        answer:
          "We don't do alterations in-house. Instead, we work closely with trusted local specialists who give your gown the care it deserves. Alterations aren't included in the price of your dress. We'll share our partners' details during your appointment so you can arrange fittings directly at a time that suits you.",
      },
    ],
  },
];

export const faqItems: FaqItem[] = faqSections.flatMap((section) => section.items);
