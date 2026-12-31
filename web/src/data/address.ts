import { INDUSTRIES, industryOf } from './industries';

/** The web address of a building: its industry's page, with the building after a # if it is not the first one there. */
export function address(view: string) {
  if (view === 'home') return '/';
  const i = industryOf(view);
  return !i ? `/#${view}` : `/${i.id}/${view === i.places[0] ? '' : `#${view}`}`;
}
export { INDUSTRIES, industryOf };
