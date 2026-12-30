/** Everything in the demos is made up. The rules follow how the real systems work. */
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

/** The LC expires on 10 April, so the second date cannot work. */
export const IMPORTS = [{ name: 'Cotton yarn', usd: 84000 }, { name: 'Sewing machines', usd: 126000 }] as const;
export const SHIPDATES = ['20 March', '18 April'] as const;

export const ROOMS = [{ name: 'City', price: 6500, no: 214 }, { name: 'River', price: 9800, no: 706 }, { name: 'Suite', price: 18000, no: 1002 }] as const;
export const DISHES = [{ name: 'Grilled hilsa', price: 950 }, { name: 'Chicken biryani', price: 480 }, { name: 'Dal and rice', price: 260 }, { name: 'Mango lassi', price: 220 }] as const;

export const SHIRTS = ['Coral', 'Violet', 'Sun', 'Teal'] as const;
/** One sewing line makes 1,000 pieces a day. Money in US dollars for one piece. */
export const LINE_A_DAY = 1000, DEADLINE = 10, FOB = 2.75, MAKING = 2.2, FABRIC_KG = 0.18, PER_CARTON = 40;

export const MEMBERS = [{ name: 'Tanvir', note: 'Paid until June' }, { name: 'Mim', note: 'Ended last week' }] as const;
export const RENEWAL = 2500;
export const CLASSES = [{ name: 'Spin', coach: 'With Coach Rafi', taken: 12, seats: 15 }, { name: 'Strength', coach: 'With Coach Lima', taken: 15, seats: 15 }, { name: 'Yoga', coach: 'With Coach Nila', taken: 6, seats: 15 }] as const;

export const CHANNELS = [
  { name: 'WhatsApp', lang: 'en', ask: 'Is the blue one still in stock?', how: 'Stock checked: 4 left', sent: 'Reply sent on WhatsApp', who: 'The AI agent', text: 'Yes, we have 4 in blue. Shall I keep one for you?', spoken: 'English', topic: 'Stock question', next: 'Keep one aside' },
  { name: 'Phone call', lang: 'bn', ask: 'আপনারা কয়টা পর্যন্ত খোলা থাকেন?', how: 'Opening hours found', sent: 'Answered on the call', who: 'The AI voice agent', text: 'আমরা রাত ৯টা পর্যন্ত খোলা আছি।', spoken: 'Bangla', topic: 'Opening hours', next: 'None needed' },
  { name: 'Instagram', lang: 'en', ask: 'How much for two?', how: 'Price list checked', sent: 'Reply sent on Instagram', who: 'The AI agent', text: 'Two come to BDT 3,700, delivery included. Want me to book it?', spoken: 'English', topic: 'Price question', next: 'Follow up tomorrow' },
  { name: 'Email', lang: 'en', ask: 'My order arrived broken. I am not happy.', how: 'A complaint, so a person is needed', sent: 'Passed to Farhana with the full story', who: 'A person, Farhana', text: 'I am sorry about that. A new one leaves today, and we will collect the broken one.', spoken: 'English', topic: 'Complaint', next: 'Send a new one' },
] as const;
