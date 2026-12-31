/** Everything in the demos is made up. The rules follow how the real systems work. */
export const REORDER = 3;
export const ITEMS = [
  { name: 'Rice, 5 kg', price: 8, stock: 5, full: 9, tone: '#ffc83d' },
  { name: 'Tea, 400 g', price: 4, stock: 9, full: 9, tone: '#f97171' },
  { name: 'Shampoo', price: 6, stock: 7, full: 9, tone: '#8f6bff' },
  { name: 'Notebook', price: 2, stock: 4, full: 9, tone: '#d9ccff' },
] as const;

export const COVER = 5000;
export const OFFICER_LIMIT = 1250;
export const CLAIMS = [
  { name: 'Hospital stay', what: 'A hospital stay', bill: 1200, share: 125 },
  { name: 'Car accident', what: 'Accident damage', bill: 2150, share: 200 },
] as const;

export const SLOTS = ['Today, 5:30 pm', 'Tomorrow, 11:00 am'] as const;
export const WARDS = [
  { name: 'Eyes', treatment: 'cornea surgery', quotes: [{ place: 'Hospital A, India', cost: 2400, nights: 5 }, { place: 'Hospital B, Thailand', cost: 3700, nights: 4 }, { place: 'Hospital C, Singapore', cost: 6200, nights: 3 }] },
  { name: 'Bones', treatment: 'a knee replacement', quotes: [{ place: 'Hospital A, India', cost: 5600, nights: 12 }, { place: 'Hospital B, Thailand', cost: 8800, nights: 10 }, { place: 'Hospital C, Singapore', cost: 14900, nights: 8 }] },
  { name: 'Kidneys', treatment: 'kidney stone surgery', quotes: [{ place: 'Hospital A, India', cost: 2700, nights: 6 }, { place: 'Hospital B, Thailand', cost: 4100, nights: 4 }, { place: 'Hospital C, Singapore', cost: 7000, nights: 3 }] },
  { name: 'Heart', treatment: 'a valve repair', quotes: [{ place: 'Hospital A, India', cost: 8000, nights: 14 }, { place: 'Hospital B, Thailand', cost: 13900, nights: 12 }, { place: 'Hospital C, Singapore', cost: 24300, nights: 10 }] },
] as const;

export const GOODS_ONLINE = [
  { name: 'Headphones', price: 32, tone: '#8f6bff' }, { name: 'Running shoes', price: 45, tone: '#f97171' },
  { name: 'Desk lamp', price: 19, tone: '#ffc83d' }, { name: 'Backpack', price: 26, tone: '#5cc9b8' },
] as const;
export const SPEEDS = [{ name: 'Tomorrow', fee: 2 }, { name: 'Today', fee: 4 }] as const;

/** The LC expires on 10 April, so the second date cannot work. */
export const IMPORTS = [{ name: 'Cotton yarn', usd: 84000 }, { name: 'Sewing machines', usd: 126000 }] as const;
export const SHIPDATES = ['20 March', '18 April'] as const;

export const ROOMS = [{ name: 'City', price: 60, no: 214 }, { name: 'River', price: 90, no: 706 }, { name: 'Suite', price: 170, no: 1002 }] as const;
export const DISHES = [{ name: 'Grilled hilsa', price: 10 }, { name: 'Chicken biryani', price: 6 }, { name: 'Dal and rice', price: 4 }, { name: 'Mango lassi', price: 3 }] as const;

export const SHIRTS = ['Coral', 'Violet', 'Sun', 'Teal'] as const;
/** One sewing line makes 1,000 pieces a day. Money in US dollars for one piece. */
export const LINE_A_DAY = 1000, DEADLINE = 10, FOB = 2.75, MAKING = 2.2, FABRIC_KG = 0.18, PER_CARTON = 40;

export const MEMBERS = [{ name: 'Tanvir', note: 'Paid until June' }, { name: 'Mim', note: 'Ended last week' }] as const;
export const RENEWAL = 25;
export const CLASSES = [{ name: 'Spin', coach: 'With Coach Rafi', taken: 12, seats: 15 }, { name: 'Strength', coach: 'With Coach Lima', taken: 15, seats: 15 }, { name: 'Yoga', coach: 'With Coach Nila', taken: 6, seats: 15 }] as const;

export const CHANNELS = [
  { name: 'WhatsApp', lang: 'en', ask: 'Is the blue one still in stock?', how: 'Stock checked: 4 left', sent: 'Reply sent on WhatsApp', who: 'The AI agent', text: 'Yes, we have 4 in blue. Shall I keep one for you?', spoken: 'English', topic: 'Stock question', next: 'Keep one aside' },
  { name: 'Phone call', lang: 'bn', ask: 'আপনারা কয়টা পর্যন্ত খোলা থাকেন?', how: 'Opening hours found', sent: 'Answered on the call', who: 'The AI voice agent', text: 'আমরা রাত ৯টা পর্যন্ত খোলা আছি।', spoken: 'Bangla', topic: 'Opening hours', next: 'None needed' },
  { name: 'Instagram', lang: 'en', ask: 'How much for two?', how: 'Price list checked', sent: 'Reply sent on Instagram', who: 'The AI agent', text: 'Two come to USD 34, delivery included. Want me to book it?', spoken: 'English', topic: 'Price question', next: 'Follow up tomorrow' },
  { name: 'Email', lang: 'en', ask: 'My order arrived broken. I am not happy.', how: 'A complaint, so a person is needed', sent: 'Passed to Farhana with the full story', who: 'A person, Farhana', text: 'I am sorry about that. A new one leaves today, and we will collect the broken one.', spoken: 'English', topic: 'Complaint', next: 'Send a new one' },
] as const;
