import { getAllTenders } from './api';

const compareNames = (a, b) => a.localeCompare(b, 'ru');

// The API exposes divisions through tenders. Keep the project's directory
// available even when a division has no matches in the current inventory.
export const profileDivisions = [
  'Школа естественных наук',
  'Передовая инженерная школа',
  'Школа компьютерных наук',
  'Институт экологической и сельскохозяйственной биологии (X-BIO)',
  'Аграрный институт',
  'Школа права и управления',
  'Финансово-экономический институт',
  'Школа образования',
  'Институт социально-гуманитарных наук',
  'Институт физической культуры',
  'Школа перспективных исследований',
  'Международная школа предпринимательства',
].sort(compareNames);

export function matchesDivision(tender, name) {
  return tender.divisions?.some((division) => division.divisionName === name);
}

export async function getDivisions(signal) {
  const tenders = await getAllTenders({}, signal);
  const names = new Set(profileDivisions);
  for (const tender of tenders) {
    for (const division of tender.divisions ?? []) {
      if (division.divisionName) names.add(division.divisionName);
    }
  }
  return [...names].sort(compareNames);
}
