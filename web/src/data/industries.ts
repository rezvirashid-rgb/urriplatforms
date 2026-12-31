/** The six industries of the catalogue. Each one covers one or two buildings of the city. */
export interface Industry {
  id: string; name: string; short: string; places: string[];
  /** For search results. */
  title: string; description: string;
  /** The page's own words. */
  heading: string; answer: string;
}

export const INDUSTRIES: Industry[] = [
  { id: 'travel-aviation', name: 'Travel & Aviation', short: 'Travel', places: ['travel'],
    title: 'Travel agency, booking platform and airline software', description: 'B2B and B2C travel platforms, travel CRM, travel ERP and airline and airport systems for agencies, tour operators and airlines.',
    heading: 'Travel and aviation technology solutions', answer: 'Urri Platforms provides booking platforms, CRM, accounting and operations systems for travel companies, airlines and airport service providers.' },
  { id: 'banking-insurance-finance', name: 'Banking, Insurance & Financial Services', short: 'Banking & Insurance', places: ['banking', 'insurance'],
    title: 'Banking, trade finance and insurance software', description: 'LC automation, trade operations, eKYC, loan recovery, transaction monitoring, risk tools and insurance management for banks, lenders and insurers.',
    heading: 'Banking, insurance and financial services solutions', answer: 'Urri Platforms automates trade finance, customer onboarding, recovery, monitoring, risk and insurance work for banks, lenders, traders and insurers, with your own officers keeping every decision.' },
  { id: 'retail-distribution-supply-chain', name: 'Retail, Distribution & Supply Chain', short: 'Retail & Supply Chain', places: ['retail', 'logistics'],
    title: 'Retail POS, warehouse, distribution and fleet software', description: 'POS, grocery ordering, warehouse, distribution and fleet management systems, and a virtual try-on eyewear store, for retailers and distributors.',
    heading: 'Retail, distribution and supply chain solutions', answer: 'Urri Platforms connects the shop counter, the warehouse, the field team and the delivery vehicles, so retailers and distributors can sell faster and lose less stock.' },
  { id: 'hospitality-healthcare', name: 'Hospitality & Healthcare', short: 'Hospitality & Health', places: ['hospitality', 'healthcare'],
    title: 'Hotel, restaurant, hospital and pharmacy software', description: 'Hotel property management, restaurant software, AI camera monitoring, pharmacy and hospital management systems and an AI health companion.',
    heading: 'Hospitality and healthcare solutions', answer: 'Urri Platforms provides systems that run hotels, restaurants, hospitals and pharmacies, and help patients understand their own reports.' },
  { id: 'business-education-ai', name: 'Business, Education & AI Services', short: 'Business & AI', places: ['business'],
    title: 'AI voice agent, omnichannel inbox and business software', description: 'AI voice calling, omnichannel messaging, accounting, legal assistance, brand, education consultancy and event management solutions.',
    heading: 'Business, education and AI services', answer: 'Urri Platforms helps any organisation get noticed, answer customers, keep its books, stay within the law and put AI to work.' },
  { id: 'manufacturing-workforce-wellness', name: 'Manufacturing, Workforce & Wellness', short: 'Manufacturing & Wellness', places: ['garments', 'fitness'],
    title: 'Garment ERP, HRMS and gym management software', description: 'RMG ERP for order-to-shipment garment production, HR and payroll, and gym membership and access control software.',
    heading: 'Manufacturing, workforce and wellness solutions', answer: 'Urri Platforms runs garment production from costing to shipment, pays people accurately, and keeps gym memberships, classes and doors in order.' },
];

export const industryOf = (place: string) => INDUSTRIES.find((i) => i.places.includes(place));
