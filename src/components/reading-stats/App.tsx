import { ImageDown } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { StatCards } from './StatCards';
import { ShareDialog } from './ShareDialog';
import { Uploader } from './Uploader';
import { ParseError, parseLibrary } from './lib/parse';
import { computeStats, yearsIn } from './lib/stats';
import { clearLibrary, loadLibrary, saveLibrary } from './lib/storage';
import type { Library } from './lib/types';
import sample from './sample.csv?raw';
import './styles.css';

interface Props {
  /** Shown above the upload box. A button with class "try-sample" in it loads the sample data. */
  children?: ComponentChildren;
}

/** Reading stats from an uploaded file. Runs entirely in the browser. */
export default function App({ children }: Props) {
  const [library, setLibrary] = useState<Library | null>(loadLibrary);
  const [isSample, setIsSample] = useState(false);
  const [year, setYear] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  useEffect(() => { if (library && !isSample) saveLibrary(library); }, [library, isSample]);

  const load = (text: string, fromSample = false) => {
    try {
      setLibrary(parseLibrary(text));
      setIsSample(fromSample);
      setYear(null);
      setError(null);
    } catch (e) {
      setError(e instanceof ParseError ? e.message : 'Something went wrong reading that file.');
    }
  };

  const reset = () => {
    if (!isSample) {
      if (!confirm('Remove your books from this browser?')) return;
      clearLibrary();
    }
    setLibrary(null);
    setIsSample(false);
  };

  const stats = useMemo(() => library && computeStats(library, year), [library, year]);
  const years = useMemo(() => (library ? yearsIn(library.books) : []), [library]);
  const genresTitle = library?.source === 'goodreads' ? 'Top shelves' : library?.source === 'storygraph' ? 'Top tags' : 'Top genres';

  return (
    <div class="reading-stats">
      {!library || !stats ? (
        <>
          {/* The children are static HTML from the Astro page, so clicks are caught here. */}
          <div onClick={e => { if ((e.target as Element).closest('.try-sample')) load(sample, true); }}>{children}</div>
          <Uploader onText={load} onError={setError} error={error} />
        </>
      ) : (
        <>
          <div class="toolbar">
            <select aria-label="Period" value={year ?? ''} onChange={e => setYear(e.currentTarget.value ? Number(e.currentTarget.value) : null)}>
              <option value="">All time</option>
              {years.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
            <button type="button" class="primary" onClick={() => setSharing(true)}><ImageDown size="1rem" aria-hidden="true" /> Share image</button>
            <button type="button" class="push" onClick={reset}>{isSample ? 'Use my own data' : 'Remove my data'}</button>
          </div>
          {isSample && <p class="note">This is made-up sample data.</p>}
          <StatCards stats={stats} year={year} genresTitle={genresTitle} />
          {sharing && <ShareDialog stats={stats} year={year} genresTitle={genresTitle} onClose={() => setSharing(false)} />}
        </>
      )}
    </div>
  );
}
