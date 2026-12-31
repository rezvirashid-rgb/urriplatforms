import { SITE } from '../data/site';
import { INDUSTRIES } from '../data/industries';
import { PRODUCTS } from '../data/products';
/** Built from the same data as the pages, so a new product is never forgotten. */
export const GET = () => {
  const paths = ['/', ...INDUSTRIES.map((i) => `/${i.id}/`), '/products/', ...PRODUCTS.map((g) => `/products/${g.id}/`), '/privacy/'];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((p) => `  <url><loc>${SITE.url}${p}</loc></url>`).join('\n')}\n</urlset>\n`, { headers: { 'content-type': 'application/xml' } });
};
