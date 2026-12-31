import { setupContact } from './contact';
import { setupFinder } from './finder';
import { setupChrome } from './chrome';

/** The pages without the city: the menu, the product search, the form and the counts. */
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const contact = setupContact(calm, document.body.hasAttribute('data-preview'));
if (document.getElementById('find')) setupFinder();
setupChrome(contact, calm);
