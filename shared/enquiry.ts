/** The rules for an enquiry. The form and the server both use this file, so they can never disagree. */
export const INDUSTRIES = {
  travel: 'Travel', banking: 'Banking', retail: 'Retail', logistics: 'Supply chain', insurance: 'Insurance', hospitality: 'Hotels and restaurants', healthcare: 'Healthcare',
  garments: 'Garments and textile', fitness: 'Fitness', business: 'Business and AI', other: 'Something else',
} as const;
export type Industry = keyof typeof INDUSTRIES;

export interface Enquiry { name: string; email: string; business: string; phone: string; industry: Industry; message: string }
export type Field = keyof Enquiry;
export const LIMITS = { name: 80, email: 200, business: 100, phone: 40, message: 3000 } as const;

// Hidden characters are removed, except the two joiners that Bangla and emoji need.
const HIDDEN = /(?:(?![\u200c\u200d])[\p{Cc}\p{Cf}\u2028\u2029])+/gu, HIDDEN_IN_TEXT = /(?![\n\t\u200c\u200d])[\p{Cc}\p{Cf}]/gu;
const line = (v: unknown) => (typeof v === 'string' ? v.normalize('NFC').replace(HIDDEN, ' ').replace(/\s+/g, ' ').trim() : '');
/** Keeps line breaks. */
const text = (v: unknown) => (typeof v === 'string' ? v.normalize('NFC').replace(/\r\n?/g, '\n').replace(HIDDEN_IN_TEXT, '').replace(/\n{4,}/g, '\n\n\n').trim() : '');

export function check(input: unknown): { value: Enquiry; errors: Partial<Record<Field, string>> } {
  const v = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const industry = line(v.industry);
  const value: Enquiry = {
    name: line(v.name), email: line(v.email), business: line(v.business), phone: line(v.phone),
    industry: (Object.hasOwn(INDUSTRIES, industry) ? industry : '') as Industry, message: text(v.message),
  };
  const errors: Partial<Record<Field, string>> = {};
  if (!value.name) errors.name = 'Please tell us your name.';
  if (!value.email) errors.email = 'We need an email address to reply to.';
  else if (!/^[^\s@<>",;:()[\]\\\u200c\u200d]+@[^\s@<>"',;:()[\]\\.]+(\.[^\s@<>"',;:()[\]\\.]+)+$/.test(value.email)) errors.email = 'This email address looks incomplete. Please check it.';
  if (value.phone && !/^[+\d][\d\s().\-/]{5,}$/.test(value.phone)) errors.phone = 'Please use digits only, with + for the country code.';
  if (!value.industry) errors.industry = 'Please choose the closest one.';
  if (value.message.length < 10) errors.message = 'Please add a sentence or two.';
  for (const [k, max] of Object.entries(LIMITS) as [keyof typeof LIMITS, number][]) if (value[k].length > max) errors[k] = `Please keep this under ${max} characters.`;
  return { value, errors };
}
