import { Upload } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { useRef, useState } from 'preact/hooks';
import sampleUrl from './sample.csv?url';

const COLUMNS: { name: string; required?: boolean; contents: ComponentChildren }[] = [
  { name: 'Title', required: true, contents: 'Book title' },
  { name: 'Author', required: true, contents: 'First name, then last name (e.g., Jane Austen)' },
  { name: 'Date Read', contents: 'Date finished, in YYYY-MM-DD format. Separate rereads with semicolons.' },
  { name: 'Rating', contents: 'Number from 1 to 5. Decimals are fine (e.g., 4.5).' },
  { name: 'Pages', contents: 'Number of pages' },
  { name: 'Year Published', contents: 'Year first published (e.g., 1817). Use a minus sign for BCE (e.g., -700).' },
  { name: 'Genres', contents: 'One or more genres, separated by semicolons (e.g., Classics; Romance)' },
  {
    name: 'Author Country',
    contents: <><a href="https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2" target="_blank" rel="noreferrer">Alpha-2 country code</a> (e.g., GB, US, NG)</>,
  },
  { name: 'Author Gender', contents: 'f (woman), m (man) or nb (non-binary)' },
];

/** Excel often saves CSVs as Windows-1252, which would garble accented names. */
const decode = (bytes: ArrayBuffer) => {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1252').decode(bytes); }
};

interface Props {
  onText: (text: string) => void;
  onError: (message: string) => void;
  error: string | null;
}

export function Uploader({ onText, onError, error }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  const read = async (file: File | undefined) => {
    if (!file) return;
    try { onText(decode(await file.arrayBuffer())); } catch { onError('That file could not be read. Try exporting it again.'); }
  };

  return (
    <div class="uploader">
      <button
        type="button"
        class={over ? 'drop over' : 'drop'}
        onClick={() => input.current!.click()}
        onDragOver={e => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={e => { e.preventDefault(); setOver(false); read(e.dataTransfer?.files[0]); }}
      >
        <Upload size="1.75rem" aria-hidden="true" />
        <strong>Choose a CSV of your book data</strong>
        <span>or drop the file here</span>
      </button>
      <input
        ref={input}
        type="file"
        accept=".csv,text/csv"
        hidden
        onChange={e => { read(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }}
      />
      {error && <p class="error" role="alert">{error}</p>}

      <h2>What your file needs</h2>
      <p>
        One row per book.{' '}
        <a href={sampleUrl} download="reading-stats-example.csv">Download an example CSV</a> to fill in with your own books.
      </p>
      <table>
        <thead>
          <tr><th scope="col">Column</th><th scope="col">Required?</th><th scope="col">What to include</th></tr>
        </thead>
        <tbody>
          {COLUMNS.map(c => (
            <tr key={c.name}><td>{c.name}</td><td>{c.required ? 'Required' : 'Optional'}</td><td>{c.contents}</td></tr>
          ))}
        </tbody>
      </table>

      <h2>Your data</h2>
      <p>
        Your data stays with you; the file is read in your browser and never uploaded.
      </p>
    </div>
  );
}
