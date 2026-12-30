/** Every building in the city. `open` buildings have something to try and their own page. */
export interface Place { id: string; name: string; full: string; open?: boolean; line: string; title: string; heading: string; intro: string }

export const EMAIL = 'info@urriplatforms.com';
export const PHONE = { show: '+880 1719-923635', dial: '+8801719923635' };

export const PLACES: Place[] = [
  { id: 'travel', name: 'Travel', full: 'Travel & Aviation', open: true, title: 'Travel agency, airline and airport software', line: 'Booking platforms, CRM and accounting for travel companies, airlines and airports.',
    heading: 'Software for travel and aviation', intro: 'Sell to agents and travellers, run the trip, and keep the accounts straight. Take one system, or let them work together.' },
  { id: 'banking', name: 'Banking', full: 'Banking & Financial Services', open: true, title: 'Banking and trade finance software', line: 'Trade finance, onboarding, recovery, monitoring and risk tools for banks and traders.',
    heading: 'Software for banks and financial services', intro: 'AI does the reading, checking and drafting. Your officers keep the decision, and every step stays on record.' },
  { id: 'retail', name: 'Retail', full: 'Retail', open: true, title: 'Shop, grocery and POS software', line: 'Tills, stock, accounts and WhatsApp ordering for shops with one branch or many.',
    heading: 'Software for shops', intro: 'Sell faster at the counter, take orders over WhatsApp, and always know what is on the shelf.' },
  { id: 'logistics', name: 'Supply chain', full: 'Distribution & Supply Chain', open: true, title: 'Warehouse, distribution and fleet software', line: 'Warehouse, distribution and fleet systems that follow goods from door to door.',
    heading: 'Software for distribution and supply chain', intro: 'Follow goods from the warehouse shelf to the shop floor, with the field team, the vans and the owner on the same page.' },
  { id: 'insurance', name: 'Insurance', full: 'Insurance', open: true, title: 'Insurance management software', line: 'Policies, premiums, claims and renewals in one place, with every decision on record.',
    heading: 'Software for insurers', intro: 'Issue policies, settle claims and follow renewals in one place, from first question to payout.' },
  { id: 'hospitality', name: 'Hospitality', full: 'Hotels & Restaurants', open: true, title: 'Hotel and restaurant software', line: 'Rooms, tables, kitchen and service quality for hotels and restaurants.',
    heading: 'Software for hotels and restaurants', intro: 'Look after rooms, tables, kitchen and bills from one system, and see how service is going while it is still going.' },
  { id: 'healthcare', name: 'Healthcare', full: 'Healthcare', open: true, title: 'Hospital, pharmacy and patient software', line: 'Hospital, pharmacy and patient guidance systems, in Bangla and English.',
    heading: 'Software for hospitals, pharmacies and patients', intro: 'Shorter queues, one record per patient, fewer expired medicines, and patients who understand their own reports.' },
  { id: 'garments', name: 'Garments', full: 'Textile, RMG & Manufacturing', open: true, title: 'Garment and textile factory software', line: 'Order-to-shipment control for garment and textile factories.',
    heading: 'Software for textile and garment factories', intro: 'Cost the order, plan the line, control the fabric and ship on time, in one system from merchandising to commercial documents.' },
  { id: 'fitness', name: 'Fitness', full: 'Fitness & Wellness', open: true, title: 'Gym and fitness club software', line: 'Memberships, entry, classes and billing for gyms and wellness clubs.',
    heading: 'Software for gyms and wellness clubs', intro: 'Renewals that happen by themselves, doors that know who is a member, and classes that never clash.' },
  { id: 'business', name: 'Business & AI', full: 'Business, Education & AI', open: true, title: 'Business, HR and AI software', line: 'Brand, education, events, legal, accounting, HR and AI tools for any company.',
    heading: 'Business, education and AI services', intro: 'The work every company shares: getting noticed, answering customers, keeping books, paying people and staying legal.' },
  { id: 'yours', name: 'Your industry', full: 'Your industry', title: 'Your industry', heading: '', intro: '', line: 'Not on the map? Tell us what you run and we will talk about building it.' },
];

export const TRIPS = [
  { id: 'kathmandu', city: 'Kathmandu', code: 'KTM', nights: 4, cost: { flight: 31500, hotel: 14000, transfer: 3200, visa: 1500 } },
  { id: 'bangkok', city: 'Bangkok', code: 'BKK', nights: 4, cost: { flight: 38000, hotel: 19500, transfer: 4200, visa: 7500 } },
  { id: 'dubai', city: 'Dubai', code: 'DXB', nights: 5, cost: { flight: 62000, hotel: 42000, transfer: 6500, visa: 13500 } },
  { id: 'male', city: 'Malé', code: 'MLE', nights: 3, cost: { flight: 54000, hotel: 48500, transfer: 9800, visa: 1500 } },
] as const;
