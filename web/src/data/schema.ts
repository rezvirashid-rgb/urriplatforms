import { SITE } from './site';
/** Structured data for search engines. Only what is true and printed on the page: no prices, ratings or reviews. */
const abs = (path: string) => new URL(path, SITE.url).href;
export const ORG = `${SITE.url}/#org`;
export const organisation = () => ({
  '@type': 'Organization', '@id': ORG, name: SITE.name, url: `${SITE.url}/`, logo: abs('/favicon.svg'), slogan: SITE.tagline, description: SITE.promise, email: SITE.email, telephone: SITE.phone.dial,
  contactPoint: { '@type': 'ContactPoint', contactType: 'sales', telephone: SITE.phone.dial, email: SITE.email, availableLanguage: ['en', 'bn'] },
  ...(Object.values(SITE.social).some(Boolean) ? { sameAs: Object.values(SITE.social).filter(Boolean) } : {}),
});
export const website = () => ({ '@type': 'WebSite', '@id': `${SITE.url}/#site`, url: `${SITE.url}/`, name: SITE.name, publisher: { '@id': ORG }, inLanguage: SITE.lang });
export const crumbs = (trail: [string, string][]) => ({ '@type': 'BreadcrumbList', itemListElement: trail.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(path) })) });
export const serviceOf = (name: string, description: string, path: string, goods: { id: string; name: string }[]) => ({
  '@type': 'Service', name: `${name} technology solutions`, serviceType: name, description, url: abs(path), provider: { '@id': ORG },
  hasOfferCatalog: { '@type': 'OfferCatalog', name, itemListElement: goods.map((g) => ({ '@type': 'Offer', itemOffered: { '@type': 'SoftwareApplication', name: g.name, url: abs(`/products/${g.id}/`) } })) },
});
export const software = (g: { id: string; name: string; short: string; top: string[] }, industry: string) => ({
  '@type': 'SoftwareApplication', name: g.name, description: g.short, url: abs(`/products/${g.id}/`), applicationCategory: 'BusinessApplication', applicationSubCategory: industry, operatingSystem: 'Web', featureList: g.top, provider: { '@id': ORG },
});
