import { toBlob } from 'html-to-image';
import { X } from 'lucide-preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Stats } from './lib/stats';
import { ALL_SECTIONS, StatCards, type Section } from './StatCards';

// Layout size in CSS pixels. Condensed is exported at 1080 x 1920 px.
const FORMATS: Record<string, { label: string; width: number; height?: number; sections: Section[] }> = {
  condensed: { label: 'Condensed (9:16)', width: 738, height: 1312, sections: ['totals', 'timeline', 'genres', 'map'] },
  full: { label: 'Full stats', width: 855, sections: ALL_SECTIONS },
};
// Fills the space the map would take when there are no author countries.
const CONDENSED_WITHOUT_MAP: Section[] = ['totals', 'timeline', 'pages', 'authors', 'genres'];
const SITE_NAME = 'josholivier.com/reading-stats';
const EXPORT_WIDTH = 1080;
const FULL_PIXEL_RATIO = 2;

interface Props {
  stats: Stats;
  year: number | null;
  genresTitle: string;
  onClose: () => void;
}

export function ShareDialog({ stats, year, genresTitle, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [format, setFormat] = useState('condensed');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => (document.documentElement.classList.contains('dark') ? 'dark' : 'light'));
  const [title, setTitle] = useState(year === null ? 'My reading stats' : `My ${year} in books`);
  const [scale, setScale] = useState(0.5);
  const [cardHeight, setCardHeight] = useState(0);
  const [fit, setFit] = useState(1);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { width, height } = FORMATS[format];
  const sections = format === 'condensed' && stats.countries.length === 0 ? CONDENSED_WITHOUT_MAP : FORMATS[format].sections;
  const fileName = `reading-stats-${year ?? 'all-time'}-${format}.png`;

  useEffect(() => { dialog.current!.showModal(); }, []);

  // Shrink the preview to the dialog, and the content to the fixed-size formats.
  useLayoutEffect(() => {
    const measure = () => {
      setScale(Math.min(1, frame.current!.clientWidth / width));
      setCardHeight(card.current!.offsetHeight);
      const room = body.current!.parentElement!.clientHeight;
      setFit(height ? Math.min(1, room / body.current!.offsetHeight) : 1);
    };
    measure();
    const observer = new ResizeObserver(measure);
    [frame.current!, card.current!, body.current!].forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, [format]);

  const render = async () => {
    await document.fonts.ready;
    const blob = await toBlob(card.current!, { pixelRatio: height ? EXPORT_WIDTH / width : FULL_PIXEL_RATIO });
    if (!blob) throw new Error('empty image');
    return blob;
  };

  const run = (action: () => Promise<string | null>) => async () => {
    setBusy(true);
    setStatus(null);
    try {
      setStatus(await action());
    } catch (e) {
      // Closing the system share sheet isn't a failure.
      if ((e as Error).name !== 'AbortError') setStatus('That did not work in this browser. Try Download instead.');
    } finally {
      setBusy(false);
    }
  };

  const download = run(async () => {
    const url = URL.createObjectURL(await render());
    Object.assign(document.createElement('a'), { href: url, download: fileName }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return 'Image saved.';
  });

  const copy = run(async () => {
    // Safari only allows this if the clipboard gets the promise, not the finished image.
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': render() })]);
    return 'Image copied.';
  });

  const share = run(async () => {
    await navigator.share({ files: [new File([await render()], fileName, { type: 'image/png' })] });
    return null;
  });

  const canShare = typeof navigator.canShare === 'function'
    && navigator.canShare({ files: [new File([''], 'x.png', { type: 'image/png' })] });

  return (
    <dialog ref={dialog} class="share" aria-label="Share image" onClose={onClose} onClick={e => e.target === dialog.current && dialog.current!.close()}>
      <div class="share-inner">
        <div class="share-head">
          <h2>Share image</h2>
          <button type="button" class="icon" aria-label="Close" onClick={() => dialog.current!.close()}><X size="1.1rem" /></button>
        </div>
        <div class="share-options">
          <label>Title <input type="text" maxLength={40} value={title} onInput={e => setTitle(e.currentTarget.value)} /></label>
          <label>Size
            <select value={format} onChange={e => setFormat(e.currentTarget.value)}>
              {Object.entries(FORMATS).map(([id, f]) => <option key={id} value={id}>{f.label}</option>)}
            </select>
          </label>
          <label>Theme
            <select value={theme} onChange={e => setTheme(e.currentTarget.value as 'dark' | 'light')}>
              <option value="dark">Dark</option>
              <option value="light">Light</option>
            </select>
          </label>
        </div>
        <div class="share-actions">
          <button type="button" class="primary" disabled={busy} onClick={download}>{busy ? 'Working…' : 'Download'}</button>
          {'ClipboardItem' in window && <button type="button" disabled={busy} onClick={copy}>Copy</button>}
          {canShare && <button type="button" disabled={busy} onClick={share}>Share…</button>}
          <span role="status">{status}</span>
        </div>
        <div class="share-frame" ref={frame} style={{ height: `${cardHeight * scale}px` }}>
          <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0', width: `${width}px` }}>
            <div class={`share-card ${theme}`} ref={card} style={{ width: `${width}px`, height: height ? `${height}px` : undefined }}>
              <h2>{title}</h2>
              <div class="share-body">
                <div ref={body} style={{ transform: `scale(${fit})`, transformOrigin: '50% 0' }}>
                  <StatCards stats={stats} year={year} sections={sections} genresTitle={genresTitle} interactive={false} />
                </div>
              </div>
              <div class="share-foot">Created with {SITE_NAME}</div>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}
