import Papa from 'papaparse';
import { addAuthorInfo, authorKey, cleanGenres, headerKey } from './normalize';
import type { Authors, Book, Library, Source } from './types';

// Accepted header names per field, compared with case and punctuation ignored.
const COLUMNS = {
  title: ['title', 'booktitle', 'name'],
  author: ['author', 'authors'],
  status: ['exclusiveshelf', 'readstatus', 'status'],
  dates: ['datesread', 'dateread', 'lastdateread', 'datefinished', 'finished'],
  readCount: ['readcount'],
  rating: ['myrating', 'starrating', 'rating'],
  pages: ['numberofpages', 'pages', 'pagecount'],
  pubYear: ['originalpublicationyear', 'yearpublished', 'pubyear', 'publicationyear', 'year'],
  genres: ['genres', 'genre', 'categories', 'category', 'bookshelves', 'tags'],
  country: ['authorcountry', 'country'],
  gender: ['authorgender', 'gender'],
} as const;

const toNumber = (v: string) => {
  const s = v.trim();
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

// What Excel turns dates into when it saves a CSV: 5/9/2026 or 9.5.2026.
const YEAR_LAST = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?!\d)/;

/**
 * Accepts 2026, 2026-05 and 2026-05-09, with - or / as the separator, and dates
 * that end in the year. Those are read month first unless `dayFirst` is set.
 */
export function parseDate(raw: string, dayFirst = false): string | null {
  const last = raw.trim().match(YEAR_LAST);
  const m = last
    ? [last[0], last[3], ...(dayFirst ? [last[2], last[1]] : [last[1], last[2]])]
    : raw.trim().match(/^(\d{4})(?:[-/](\d{1,2})(?:[-/](\d{1,2}))?)?(?!\d)/);
  if (!m) return null;
  const [, y, mo, d] = m;
  if (mo && (+mo < 1 || +mo > 12)) return null;
  if (d && (+d < 1 || +d > 31)) return null;
  return [y, mo?.padStart(2, '0'), d?.padStart(2, '0')].filter(Boolean).join('-');
}

/** A cell can hold several reads ("a; b" or "a, b"), each possibly a start-end range. */
export function parseDates(cell: string, dayFirst = false): string[] {
  const dates = cell.split(/[;,]/).map(part => {
    const range = part.trim().match(/^(\d{4}\/\d{1,2}\/\d{1,2})\s*-\s*(\d{4}\/\d{1,2}\/\d{1,2})$/);
    return parseDate(range ? range[2] : part, dayFirst);
  });
  return [...new Set(dates.filter((d): d is string => d !== null))].sort();
}

export class ParseError extends Error {}

export function parseLibrary(text: string): Library {
  const { data, meta } = Papa.parse<Record<string, string>>(text.replace(/^\uFEFF/, ''), {
    header: true,
    skipEmptyLines: 'greedy',
  });

  const headers = new Map((meta.fields ?? []).map(h => [headerKey(h), h]));
  const columnsFor = (field: keyof typeof COLUMNS) =>
    COLUMNS[field].filter(c => headers.has(c)).map(c => headers.get(c)!);
  const columns = Object.fromEntries(
    Object.keys(COLUMNS).map(f => [f, columnsFor(f as keyof typeof COLUMNS)])
  ) as Record<keyof typeof COLUMNS, string[]>;

  if (columns.title.length === 0 || columns.author.length === 0) {
    throw new ParseError('This file needs at least a "Title" and an "Author" column. Is it a CSV export?');
  }

  const source: Source = headers.has('exclusiveshelf') ? 'goodreads'
    : headers.has('readstatus') ? 'storygraph'
    : 'csv';

  // 25/12/2026 can only be day first, and then so is the rest of the file.
  const dayFirst = data.some(row => columns.dates.some(c =>
    (row[c] ?? '').split(/[;,]/).some(part => Number(part.trim().match(YEAR_LAST)?.[1]) > 12)));

  const books = new Map<string, Book>();
  const authors: Authors = {};

  for (const row of data) {
    // First non-empty value, so a blank original year falls back to the edition's.
    const get = (field: keyof typeof COLUMNS) =>
      columns[field].map(c => (row[c] ?? '').trim()).find(v => v !== '') ?? '';

    // Goodreads appends the series: "Dune (Dune, #1)".
    const title = get('title').replace(/\s*\([^()]*#[^()]*\)\s*$/, '');
    const author = get('author').split(/[;,]/)[0].replace(/\s+/g, ' ').trim();
    if (!title || !author) continue;

    const status = get('status').toLowerCase();
    if (columns.status.length > 0 && !['read', 'done', 'finished'].includes(status)) continue;

    const reads = parseDates(get('dates'), dayFirst);
    const count = Math.max(1, toNumber(get('readCount')) ?? 1);
    const rating = toNumber(get('rating'));
    const pages = toNumber(get('pages'));
    const pubYear = toNumber(get('pubYear'));

    const book: Book = {
      title,
      author,
      rating: rating !== null && rating > 0 && rating <= 5 ? rating : null,
      pages: pages !== null && pages > 0 ? pages : null,
      pubYear: pubYear !== null && pubYear !== 0 ? Math.trunc(pubYear) : null,
      genres: cleanGenres(get('genres').split(/[;,]/)),
      reads,
      undated: Math.max(0, count - reads.length),
    };

    // The same book on two rows means two reads (or two editions).
    const key = `${title.toLowerCase()}|${authorKey(author)}`;
    const seen = books.get(key);
    if (seen) {
      seen.reads = [...new Set([...seen.reads, ...book.reads])].sort();
      seen.undated += book.undated;
      seen.rating ??= book.rating;
      seen.pages ??= book.pages;
      seen.pubYear ??= book.pubYear;
      seen.genres = [...new Set([...seen.genres, ...book.genres])];
    } else {
      books.set(key, book);
    }

    addAuthorInfo(authors, author, get('gender'), get('country'));
  }

  if (books.size === 0) {
    throw new ParseError('No finished books found in this file. Only books marked as read are counted.');
  }
  return { source, books: [...books.values()], authors };
}
