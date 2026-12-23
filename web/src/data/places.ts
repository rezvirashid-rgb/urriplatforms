/** Every building in the city. `open` buildings have a working demo and their own page. */
export interface Place { id: string; name: string; stage: string; open?: boolean; line: string; soon?: string }

export const EMAIL = 'admin@urriplatforms.com';

export const PLACES: Place[] = [
  { id: 'travel', name: 'Travel', stage: 'Running today', open: true, line: 'Enquiries, quotes, bookings, tickets and accounts for travel agencies.' },
  { id: 'retail', name: 'Retail', stage: 'In development', line: 'Tills, stock, purchasing and books for shops with one branch or many.', soon: 'You will scan items at the till, print a receipt and watch the stock room react.' },
  { id: 'insurance', name: 'Insurance', stage: 'Proof of concept', line: 'Policies, claims and payouts, with every decision on record.', soon: 'You will file a claim and follow it to a decision.' },
  { id: 'healthcare', name: 'Healthcare', stage: 'Proof of concept', line: 'Doctor visits, records and treatment abroad, in one place.', soon: 'You will book a doctor and compare treatment abroad.' },
  { id: 'ecommerce', name: 'eCommerce', stage: 'Planned', line: 'Orders, warehouse and delivery for online shops.', soon: 'You will place an order and ride along with the parcel.' },
  { id: 'yours', name: 'Your industry', stage: 'Empty lot', line: 'Not on the map yet? Tell us what you run and we will talk about building it.' },
];

export const TOWER: Place = { id: 'tower', name: 'Urri Platforms', stage: 'Head office', line: 'The team behind every building, and the systems that connect them.' };

export const TRIPS = [
  { id: 'kathmandu', city: 'Kathmandu', code: 'KTM', nights: 4, cost: { flight: 31500, hotel: 14000, transfer: 3200, visa: 1500 } },
  { id: 'bangkok', city: 'Bangkok', code: 'BKK', nights: 4, cost: { flight: 38000, hotel: 19500, transfer: 4200, visa: 7500 } },
  { id: 'dubai', city: 'Dubai', code: 'DXB', nights: 5, cost: { flight: 62000, hotel: 42000, transfer: 6500, visa: 13500 } },
  { id: 'male', city: 'Malé', code: 'MLE', nights: 3, cost: { flight: 54000, hotel: 48500, transfer: 9800, visa: 1500 } },
] as const;
