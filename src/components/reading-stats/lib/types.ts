export type Gender = 'f' | 'm' | 'nb';

export interface Book {
  title: string;
  /** Primary author only: stats are counted per primary author. */
  author: string;
  /** Everyone credited, if known. The author rankings count a book for each of them. */
  credited?: string[];
  rating: number | null;
  pages: number | null;
  /** Negative for BCE. */
  pubYear: number | null;
  genres: string[];
  /** One entry per dated read: YYYY-MM-DD, YYYY-MM or YYYY. Sorted ascending. */
  reads: string[];
  /** Finished reads the file gives no date for. They only count towards "All time". */
  undated: number;
}

export interface AuthorInfo {
  gender?: Gender;
  /** Lowercase ISO 3166-1 alpha-2 code. */
  country?: string;
}

export type Authors = Record<string, AuthorInfo>;

export type Source = 'goodreads' | 'storygraph' | 'csv';

export interface Library {
  source: Source;
  books: Book[];
  /** Keyed by authorKey(). */
  authors: Authors;
}
