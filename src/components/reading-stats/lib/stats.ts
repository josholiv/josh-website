import { authorKey } from './normalize';
import type { Authors, Book, Gender, Library } from './types';

export interface Count { label: string; count: number }
export interface Point { title: string; value: number }

export interface Stats {
  totalBooks: number;
  avgRating: number | null;
  totalAuthors: number;
  avgPages: number | null;
  timeBars: Count[];
  /** Reads left out of timeBars because the file has no (precise enough) date. */
  untimed: number;
  ratings: { star: number; count: number }[];
  topAuthors: Count[];
  topRatedAuthors: { label: string; avg: number; count: number }[];
  pages: Point[];
  pubYears: Point[];
  genders: Count[];
  genres: Count[];
  countries: { iso: string; count: number }[];
  mappedAuthors: number;
}

export const GENDER_LABELS: Record<Gender, string> = { f: 'Women', m: 'Men', nb: 'Non-binary' };

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const byCount = (a: Count, b: Count) => b.count - a.count || a.label.localeCompare(b.label);
const titleCase = (s: string) => s.replace(/(^|\s)\S/g, c => c.toUpperCase());

function tally(labels: string[]): Count[] {
  const counts = new Map<string, number>();
  for (const l of labels) counts.set(l, (counts.get(l) ?? 0) + 1);
  return [...counts].map(([label, count]) => ({ label, count })).sort(byCount);
}

export function yearsIn(books: Book[]): number[] {
  return [...new Set(books.flatMap(b => b.reads.map(r => Number(r.slice(0, 4)))))].sort((a, b) => b - a);
}

/** Books read in `year`, or every book when year is null. */
function booksIn(books: Book[], year: number | null): Book[] {
  return year === null ? books : books.filter(b => b.reads.some(r => r.startsWith(String(year))));
}

export function computeStats({ books: all, authors }: Pick<Library, 'books' | 'authors'>, year: number | null): Stats {
  const books = booksIn(all, year);
  // One row per read: a reread counts again, as it does in "books read".
  const reads = books.flatMap(book => [
    ...book.reads.filter(d => year === null || d.startsWith(String(year))).map(date => ({ book, date })),
    ...(year === null ? Array.from({ length: book.undated }, () => ({ book, date: '' })) : []),
  ]);

  const numbers = (pick: (b: Book) => number | null) =>
    reads.map(r => pick(r.book)).filter((n): n is number => n !== null);
  const points = (pick: (b: Book) => number | null): Point[] =>
    reads
      .flatMap(({ book }) => { const value = pick(book); return value === null ? [] : [{ title: book.title, value }]; })
      .sort((a, b) => a.value - b.value);

  const names = new Map(books.map(b => [authorKey(b.author), b.author]));
  const credits = new Map<string, { label: string; books: Book[] }>();
  for (const book of books) {
    for (const [key, label] of new Map((book.credited ?? [book.author]).map(a => [authorKey(a), a]))) {
      if (!credits.has(key)) credits.set(key, { label, books: [] });
      credits.get(key)!.books.push(book);
    }
  }
  const byAuthor = [...credits.values()];

  const { timeBars, untimed } = timeline(reads.map(r => r.date), year);
  const ratings = numbers(b => b.rating);
  const avgPages = mean(numbers(b => b.pages));
  const { genders, countries, mappedAuthors } = authorStats([...names.keys()], authors);

  return {
    totalBooks: reads.length,
    avgRating: mean(ratings),
    totalAuthors: names.size,
    avgPages: avgPages === null ? null : Math.round(avgPages),
    timeBars,
    untimed,
    ratings: [5, 4, 3, 2, 1].map(star => ({ star, count: ratings.filter(r => Math.max(1, Math.round(r)) === star).length })),
    topAuthors: byAuthor
      .map(a => ({ label: a.label, count: a.books.length }))
      .filter(a => a.count >= 2)
      .sort(byCount)
      .slice(0, 5),
    // Two rated books minimum, so a single 5-star read can't top the list.
    topRatedAuthors: byAuthor
      .map(a => ({ label: a.label, rated: a.books.map(b => b.rating).filter((r): r is number => r !== null) }))
      .filter(a => a.rated.length >= 2)
      .map(a => ({ label: a.label, avg: mean(a.rated)!, count: a.rated.length }))
      .sort((a, b) => b.avg - a.avg || byCount(a, b))
      .slice(0, 5),
    pages: points(b => b.pages),
    pubYears: points(b => b.pubYear),
    genders,
    genres: tally(books.flatMap(b => b.genres)).slice(0, 5).map(g => ({ ...g, label: titleCase(g.label) })),
    countries,
    mappedAuthors,
  };
}

/** Per year for all time; per month within a single year. */
function timeline(dates: string[], year: number | null) {
  if (year !== null) {
    const months = dates.filter(d => d.length >= 7).map(d => Number(d.slice(5, 7)));
    const timeBars = [...'JFMAMJJASOND'].map((label, i) => ({ label, count: months.filter(m => m === i + 1).length }));
    return { timeBars, untimed: dates.length - months.length };
  }
  const years = dates.filter(Boolean).map(d => Number(d.slice(0, 4)));
  if (years.length === 0) return { timeBars: [], untimed: dates.length };
  const first = Math.min(...years);
  const span = Math.max(...years) - first + 1;
  // Include empty years, so gaps in reading show as gaps. One absurd date
  // shouldn't produce a thousand bars, though, so only fill sensible spans.
  const labels = span <= 40 ? Array.from({ length: span }, (_, i) => first + i) : [...new Set(years)].sort((a, b) => a - b);
  return {
    timeBars: labels.map(y => ({ label: String(y), count: years.filter(x => x === y).length })),
    untimed: dates.length - years.length,
  };
}

function authorStats(keys: string[], authors: Authors) {
  const infos = keys.map(k => authors[k] ?? {});
  const countries = tally(infos.flatMap(i => (i.country ? [i.country] : [])))
    .map(({ label, count }) => ({ iso: label, count }));
  return {
    genders: tally(infos.flatMap(i => (i.gender ? [GENDER_LABELS[i.gender]] : []))),
    countries,
    mappedAuthors: countries.reduce((n, c) => n + c.count, 0),
  };
}
