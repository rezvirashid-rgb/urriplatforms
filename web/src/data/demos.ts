/** Everything in the demos is made up. The rules follow how the real systems work. */
export { EMAIL } from './places';

export const REORDER = 3;
export const ITEMS = [
  { name: 'Rice, 5 kg', price: 460, stock: 5, full: 9, tone: '#ffc83d' },
  { name: 'Tea, 400 g', price: 240, stock: 9, full: 9, tone: '#f97171' },
  { name: 'Shampoo', price: 320, stock: 7, full: 9, tone: '#8f6bff' },
  { name: 'Notebook', price: 90, stock: 4, full: 9, tone: '#d9ccff' },
] as const;

export const COVER = 200000;
export const OFFICER_LIMIT = 50000;
export const CLAIMS = [
  { name: 'Hospital stay', what: 'A hospital stay', bill: 48000, share: 5000 },
  { name: 'Car accident', what: 'Accident damage', bill: 86000, share: 8000 },
] as const;

export const SLOTS = ['Today, 5:30 pm', 'Tomorrow, 11:00 am'] as const;
export const WARDS = [
  { name: 'Eyes', treatment: 'cornea surgery', quotes: [{ place: 'Hospital A, India', cost: 265000, nights: 5 }, { place: 'Hospital B, Thailand', cost: 410000, nights: 4 }, { place: 'Hospital C, Singapore', cost: 690000, nights: 3 }] },
  { name: 'Bones', treatment: 'a knee replacement', quotes: [{ place: 'Hospital A, India', cost: 620000, nights: 12 }, { place: 'Hospital B, Thailand', cost: 980000, nights: 10 }, { place: 'Hospital C, Singapore', cost: 1650000, nights: 8 }] },
  { name: 'Kidneys', treatment: 'kidney stone surgery', quotes: [{ place: 'Hospital A, India', cost: 295000, nights: 6 }, { place: 'Hospital B, Thailand', cost: 455000, nights: 4 }, { place: 'Hospital C, Singapore', cost: 780000, nights: 3 }] },
  { name: 'Heart', treatment: 'a valve repair', quotes: [{ place: 'Hospital A, India', cost: 890000, nights: 14 }, { place: 'Hospital B, Thailand', cost: 1540000, nights: 12 }, { place: 'Hospital C, Singapore', cost: 2700000, nights: 10 }] },
] as const;

export const GOODS_ONLINE = [
  { name: 'Headphones', price: 3200, tone: '#8f6bff' }, { name: 'Running shoes', price: 4500, tone: '#f97171' },
  { name: 'Desk lamp', price: 1850, tone: '#ffc83d' }, { name: 'Backpack', price: 2600, tone: '#5cc9b8' },
] as const;
export const SPEEDS = [{ name: 'Tomorrow', fee: 70 }, { name: 'Today', fee: 150 }] as const;
