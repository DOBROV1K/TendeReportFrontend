import { getAllTenders } from './api';
import { decimalCents } from './tenderSort';

const compareNames = (a, b) => a.localeCompare(b, 'ru');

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

export async function getTenderCatalog(signal) {
  const tenders = await getAllTenders({}, signal);
  const names = new Set(profileDivisions);
  const prices = new Map();
  for (const tender of tenders) {
    for (const division of tender.divisions ?? []) {
      if (division.divisionName) names.add(division.divisionName);
    }
    const cents = decimalCents(tender.estimatedPrice);
    if (cents !== null) prices.set(cents, String(tender.estimatedPrice));
  }
  return {
    divisions: [...names].sort(compareNames),
    prices: [...prices.keys()].sort((a, b) => Number(a - b)).map((cents) => prices.get(cents)),
  };
}
