import { BookOpen, ScrollText, Star, Users } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { formatYear, formatYearEra } from './lib/plot';
import { GENDER_LABELS, type Stats } from './lib/stats';
import { PieChart } from './PieChart';
import { Raincloud } from './Raincloud';
import { WorldMap } from './WorldMap';

export type Section = 'totals' | 'timeline' | 'pages' | 'authors' | 'dates' | 'genres' | 'map';
export const ALL_SECTIONS: Section[] = ['totals', 'timeline', 'pages', 'authors', 'dates', 'genres', 'map'];

interface Props {
  stats: Stats;
  /** Null for all time. Decides between per-month and per-year bars. */
  year: number | null;
  sections?: Section[];
  genresTitle?: string;
  datesTitle?: string;
  datesLabel?: string;
  /** Extra sentence under the gender chart, e.g. where the data comes from. */
  genderNote?: string;
  /** False for images: hides controls and tooltips. */
  interactive?: boolean;
}

const Card = ({ title, children, wide }: { title: string; children: ComponentChildren; wide?: boolean }) => (
  <section class={wide ? 'card wide' : 'card'}>
    <h3>{title}</h3>
    {children}
  </section>
);

const Bars = ({ rows, max, stars }: { rows: { label: string; value: number; text: string; title?: string }[]; max: number; stars?: boolean }) => (
  <div class="bars">
    {rows.map(r => (
      <div class="bar-row" key={r.label} title={r.title}>
        <span class={stars ? 'bar-label stars' : 'bar-label'}>{r.label}</span>
        <span class="bar-track"><span class="bar-fill" style={{ width: `${(r.value / max) * 100}%` }} /></span>
        <span class="bar-value mono" style={{ minWidth: `${Math.max(...rows.map(x => x.text.length))}ch` }}>{r.text}</span>
      </div>
    ))}
  </div>
);

const countRows = (rows: { label: string; count: number }[]) =>
  rows.map(r => ({ label: r.label, value: r.count, text: String(r.count), title: `${r.count} ${r.count === 1 ? 'book' : 'books'}` }));

const maxCount = (rows: { count: number }[]) => Math.max(1, ...rows.map(r => r.count));

/** Lets the glow in styles.css follow the mouse. */
const moveGlow = (e: MouseEvent) => {
  const card = (e.target as Element).closest<HTMLElement>('.card');
  if (!card) return;
  const box = card.getBoundingClientRect();
  card.style.setProperty('--mouse-x', `${e.clientX - box.left}px`);
  card.style.setProperty('--mouse-y', `${e.clientY - box.top}px`);
};

/** The stat cards, shared by the reading stats tool, the bookshelf and blog posts. Sections with no data for them are left out. */
export function StatCards({
  stats: s, year, sections = ALL_SECTIONS, interactive = true,
  genresTitle = 'Top genres', datesTitle = 'Publication date distribution', datesLabel = 'original publication year', genderNote,
}: Props) {
  const totals = [
    { Icon: BookOpen, value: s.totalBooks.toLocaleString('en-US'), label: s.totalBooks === 1 ? 'book read' : 'books read' },
    s.avgRating !== null && { Icon: Star, value: s.avgRating.toFixed(1), label: 'avg rating' },
    { Icon: Users, value: s.totalAuthors.toLocaleString('en-US'), label: s.totalAuthors === 1 ? 'author read' : 'authors read' },
    s.avgPages !== null && { Icon: ScrollText, value: s.avgPages.toLocaleString('en-US'), label: 'avg page length' },
  ].filter(t => t !== false);

  const timeMax = maxCount(s.timeBars);
  const manyBars = s.timeBars.length > 7;
  // Counts sit above the bars and take up 1rem, which the bar heights have to leave free.
  const showCounts = s.timeBars.length <= 16;
  const genderedAuthors = s.genders.reduce((n, g) => n + g.count, 0);
  const hasNonBinary = s.genders.some(g => g.label === GENDER_LABELS.nb);
  const hasRatings = s.ratings.some(r => r.count > 0);

  const render: Record<Section, () => ComponentChildren> = {
    totals: () => (
      <div class="totals">
        {totals.map(({ Icon, value, label }) => (
          <div class="card total" key={label}>
            <Icon size="1.5rem" aria-hidden="true" />
            <span class="total-value mono">{value}</span>
            <span class="total-label">{label}</span>
          </div>
        ))}
      </div>
    ),
    timeline: () => (s.timeBars.some(b => b.count > 0) || hasRatings) && (
      <div class="row">
        {s.timeBars.some(b => b.count > 0) && (
          <Card title={year === null ? 'Books per year' : 'Books per month'}>
            <div class={manyBars ? 'columns many' : 'columns'}>
              {s.timeBars.map((b, i) => (
                <div class="column" key={i} title={interactive ? `${b.label}: ${b.count}` : undefined}>
                  {showCounts && <span class="mono">{b.count}</span>}
                  <span class="column-bar" style={{ height: `calc((100% - ${showCounts ? 1 : 0}rem) * ${b.count / timeMax})` }} />
                  <span class="column-label">
                    {year !== null || !manyBars ? b.label
                      : i % Math.ceil(s.timeBars.length / 12) === 0 ? `’${b.label.slice(-2)}` : ''}
                  </span>
                </div>
              ))}
            </div>
            {interactive && s.untimed > 0 && (
              <p class="note">{s.untimed} more without {year === null ? 'a finish date' : 'an exact month'}</p>
            )}
          </Card>
        )}
        {hasRatings && (
          <Card title="Rating distribution">
            <Bars stars max={maxCount(s.ratings)} rows={s.ratings.map(r => ({ label: '★'.repeat(r.star), value: r.count, text: String(r.count) }))} />
          </Card>
        )}
      </div>
    ),
    pages: () => s.pages.length >= 4 && (
      <Card title="Page count distribution" wide>
        <Raincloud points={s.pages} label="pages" min={0} interactive={interactive} />
      </Card>
    ),
    authors: () => s.topAuthors.length > 0 && (
      <div class="row">
        <Card title="Most read authors"><Bars max={maxCount(s.topAuthors)} rows={countRows(s.topAuthors)} /></Card>
        {s.topRatedAuthors.length > 0 && (
          <Card title="Highest rated authors">
            <Bars max={5} rows={s.topRatedAuthors.map(a => ({ label: a.label, value: a.avg, text: a.avg.toFixed(1), title: `${a.count} rated books` }))} />
          </Card>
        )}
      </div>
    ),
    dates: () => s.pubYears.length >= 4 && (
      <Card title={datesTitle} wide>
        <Raincloud points={s.pubYears} label={datesLabel} format={s.pubYears[0].value < 0 ? formatYearEra : formatYear} max={new Date().getFullYear()} interactive={interactive} />
      </Card>
    ),
    genres: () => (s.genders.length > 0 || s.genres.length > 0) && (
      <div class="row">
        {s.genders.length > 0 && (
          <Card title="Authors by gender">
            <PieChart data={s.genders} />
            <p class="note">
              {genderedAuthors < s.totalAuthors && `${genderedAuthors} of `}{s.totalAuthors} {s.totalAuthors === 1 ? 'author' : 'authors'}
            </p>
            {(hasNonBinary || genderNote) && (
              <p class="note detail">
                {hasNonBinary && 'Non-binary includes agender and other identities outside the binary. '}{genderNote}
              </p>
            )}
          </Card>
        )}
        {s.genres.length > 0 && <Card title={genresTitle}><Bars max={maxCount(s.genres)} rows={countRows(s.genres)} /></Card>}
      </div>
    ),
    map: () => s.countries.length > 0 && (
      <Card title="Authors by country" wide>
        <WorldMap countries={s.countries} mappedAuthors={s.mappedAuthors} interactive={interactive} />
      </Card>
    ),
  };

  return (
    <div class={interactive ? 'stats interactive' : 'stats'} onMouseMove={interactive ? moveGlow : undefined}>
      {sections.map(id => <div class="section" key={id}>{render[id]()}</div>)}
    </div>
  );
}
