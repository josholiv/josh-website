// Shared by the CSV upload and the site's own book data. Keep papaparse out of here:
// it doesn't run on Cloudflare, where the bookshelf page is rendered.
import type { Authors, Gender } from './types';

export const authorKey = (name: string) => name.toLowerCase().replace(/\s+/g, ' ').trim();

/** Ignores case and punctuation. */
export const headerKey = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, '');

// Shelves that say something about the reader or the copy, not the book.
const NOT_GENRES = new Set([
  'read', 'to read', 'currently reading', 'did not finish', 'dnf', 'abandoned', 'paused',
  'owned', 'own', 'books i own', 'favorites', 'favourites', 'favorite', 'favourite', 'wishlist',
  'library', 'kindle', 'ebook', 'ebooks', 'audiobook', 'audiobooks', 'audio', 'default',
  'reread', 're read', 'rereads', 'book club', 'bookclub', 'school', 'read for school',
  'fiction', 'nonfiction', 'non fiction', 'novels', 'literature', 'adult', 'books',
]);

const normalizeGenre = (raw: string) =>
  raw.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_\s]+/g, ' ').trim().toLowerCase();

const isGenre = (g: string) => g !== '' && !NOT_GENRES.has(g) && !/\d{4}/.test(g);

export const cleanGenres = (raw: string[]) => [...new Set(raw.map(normalizeGenre).filter(isGenre))];

const GENDERS: Record<string, Gender> = {
  f: 'f', female: 'f', woman: 'f', m: 'm', male: 'm', man: 'm',
  nb: 'nb', nonbinary: 'nb', enby: 'nb', agender: 'nb', genderfluid: 'nb', genderqueer: 'nb',
};

/** Records an author's gender and country, ignoring values that aren't recognized. */
export function addAuthorInfo(authors: Authors, author: string, rawGender: string, rawCountry: string) {
  const gender = GENDERS[headerKey(rawGender)];
  const code = rawCountry.trim().toLowerCase();
  const country = code === 'uk' ? 'gb' : code;
  const validCountry = /^[a-z]{2}$/.test(country);
  if (!gender && !validCountry) return;
  const info = (authors[authorKey(author)] ??= {});
  if (gender) info.gender = gender;
  if (validCountry) info.country = country;
}
