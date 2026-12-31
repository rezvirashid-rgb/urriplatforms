/**
 * The one file to edit for contact details, social pages and search verification.
 * A social icon shows on the site only when its address is filled in.
 */
export const SITE = {
  url: 'https://urriplatforms.com',
  name: 'Urri Platforms',
  tagline: 'Transform Operations. Accelerate Growth.',
  promise: 'We help organisations increase revenue, reduce operational costs and improve business efficiency through intelligent technology solutions.',
  email: 'info@urriplatforms.com',
  phone: { show: '+880 1895-610102', dial: '+8801895610102' },
  /** The same number without the plus, as WhatsApp wants it. */
  whatsapp: '8801895610102',
  social: { facebook: '', linkedin: '', instagram: '', youtube: '' },
  /** The codes Google Search Console and Bing Webmaster Tools give you, to prove the site is yours. */
  verify: { google: '', bing: '' },
  currency: 'USD', locale: 'en-US', lang: 'en',
};
export type Social = keyof typeof SITE.social;

/** Opens WhatsApp with the message already started. */
export const wa = (about?: string) =>
  `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(about ? `Hello Urri Platforms, I am interested in ${about}.` : 'Hello Urri Platforms, I would like to know more.')}`;
/** Every price in the demos goes through here, so another currency is one change. */
export const money = (n: number) => `${SITE.currency} ${new Intl.NumberFormat(SITE.locale).format(Math.round(n))}`;
