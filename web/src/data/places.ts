/** Every building in the city. `open` buildings have a working demo and their own page. */
export interface Place { id: string; name: string; stage: string; open?: boolean; line: string; title?: string }

export const EMAIL = 'admin@urriplatforms.com';

export const PLACES: Place[] = [
  { id: 'travel', name: 'Travel', stage: 'Running today', open: true, title: 'Travel agency software', line: 'Enquiries, quotes, bookings, tickets and accounts for travel agencies.' },
  { id: 'retail', name: 'Retail', stage: 'In development', open: true, title: 'Shop and stock software', line: 'Tills, stock, purchasing and books for shops with one branch or many.' },
  { id: 'insurance', name: 'Insurance', stage: 'Proof of concept', open: true, title: 'Insurance claims software', line: 'Policies, claims and payouts, with every decision on record.' },
  { id: 'healthcare', name: 'Healthcare', stage: 'Proof of concept', open: true, title: 'Clinic and medical travel software', line: 'Doctor visits, records and treatment abroad, in one place.' },
  { id: 'ecommerce', name: 'eCommerce', stage: 'Planned', open: true, title: 'Online shop and delivery software', line: 'Orders, warehouse and delivery for online shops.' },
  { id: 'yours', name: 'Your industry', stage: 'Empty lot', line: 'Not on the map yet? Tell us what you run and we will talk about building it.' },
];

export const TOWER: Place = { id: 'tower', name: 'Urri Platforms', stage: 'Head office', line: 'The team behind every building in this city.' };

export const TRIPS = [
  { id: 'kathmandu', city: 'Kathmandu', code: 'KTM', nights: 4, cost: { flight: 31500, hotel: 14000, transfer: 3200, visa: 1500 } },
  { id: 'bangkok', city: 'Bangkok', code: 'BKK', nights: 4, cost: { flight: 38000, hotel: 19500, transfer: 4200, visa: 7500 } },
  { id: 'dubai', city: 'Dubai', code: 'DXB', nights: 5, cost: { flight: 62000, hotel: 42000, transfer: 6500, visa: 13500 } },
  { id: 'male', city: 'Malé', code: 'MLE', nights: 3, cost: { flight: 54000, hotel: 48500, transfer: 9800, visa: 1500 } },
] as const;

/** Text under the city on each industry's own page. */
export const PAGES: Record<string, { heading: string; try: string; covers: [string, string][]; today: string }> = {
  travel: { heading: 'What the travel software does', try: 'Run a sample trip from first enquiry to take-off.', covers: [
    ['Win the customer', 'Enquiries from WhatsApp, email, phone and your website land in one list. Turn one into an itinerary and a quote, and see what you make before you send it.'],
    ['Run the trip', 'Bookings hold the passengers, tickets, hotels, visas and suppliers. Everyone on the team sees the same version.'],
    ['Follow the money', 'Invoices, payments and supplier bills in taka, Nepali rupees, dollars and other currencies, posted to the accounts as you work.'],
    ['Let people help themselves', 'Separate sign-ins for customers, partner agents and suppliers, plus a public website that takes bookings.'],
  ], today: 'The software runs now. Messages, calls, online payments and flight search stay in test mode until they are connected to your own accounts, and we test each connection with you before you rely on it.' },
  retail: { heading: 'What the retail software does', try: 'Scan items at a sample till and watch the stock room react.', covers: [
    ['Sell at the counter', 'Scan, take payment, print the receipt and handle returns. Each sale takes the items off the shelf count straight away.'],
    ['Keep shelves full', 'Stock by branch and warehouse, transfers between them, and purchase orders to your suppliers when something runs low.'],
    ['Know your customers', 'Purchase history, follow-ups, complaints, loyalty points and campaigns in the same place as the sales.'],
    ['Close the books', 'Sales, expenses, tax and supplier bills go into proper double-entry accounts, for Bangladesh, Nepal and the United States.'],
  ], today: 'In development. Selling, stock, purchasing, accounts and customer records are built. Selling without internet and the final hardening are not finished, and payment services have only been tested against stand-ins, so it is not in shops yet.' },
  insurance: { heading: 'What the insurance software does', try: 'File a sample claim and follow it to a decision.', covers: [
    ['Sell and issue policies', 'Products, prices, quotations, identity checks and payment in one line, from first question to policy.'],
    ['Settle claims fairly', 'Health, motor and life claims are checked against the policy as it stood on the day. Every deduction carries its reason.'],
    ['Keep people in charge', 'Approval limits decide who may sign what. One person approves a payout and a different person releases it.'],
    ['Spot trouble early', 'Reused photos, repeated bills and unusual claims are flagged for a person to look at. Nothing is refused by a machine alone.'],
  ], today: 'The proof of concept is finished and the core platform is being built on top of it. It runs on made-up data, with test versions of payments and partner connections. No insurer uses it yet.' },
  healthcare: { heading: 'What the healthcare software does', try: 'Book a sample visit and compare treatment abroad.', covers: [
    ['Find and see a doctor', 'Patients book for themselves or family, fill in a form before the visit, and message the doctor afterwards.'],
    ['Safer prescriptions', 'Doctors see warnings about allergies and medicines that do not mix. The doctor always decides and signs.'],
    ['Treatment abroad', 'Hospitals send quotes for the same case, side by side, with travel and the visa letter handled in the same place.'],
    ['Records stay private', 'A hospital or partner sees a record only when the patient agrees, for that case only, and every look is logged.'],
  ], today: 'A proof of concept. Payments, text messages, video calls and hospital replies are simulated. It is not used for real patients yet.' },
  ecommerce: { heading: 'What we plan for online shops', try: 'Place a sample order and ride along with the parcel.', covers: [
    ['One list of orders', 'Orders from your website, social pages and phone in one place, so nothing is promised twice.'],
    ['A calm warehouse', 'Pick lists, packing checks and labels, with stock that agrees with what the shop shows.'],
    ['Delivery you can follow', 'Hand parcels to a courier and let the customer see where they are.'],
    ['Returns and money', 'Refunds, cash on delivery and courier bills matched to the order they belong to.'],
  ], today: 'Not built yet. The city shows our idea of it. If you run an online shop, tell us what you need first and it will shape what we build.' },
};
