import world from '@svg-maps/world';
import { Globe, ChevronRight } from 'lucide-preact';
import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { countryName } from './lib/countries';
import type { Stats } from './lib/stats';
import { useTooltip } from './tooltip';

const [, , W, H] = world.viewBox.split(' ').map(Number);
const FULL = { x: 0, y: 0, w: W };
const MAX_ZOOM = 12;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

type Props = Pick<Stats, 'countries' | 'mappedAuthors'> & { interactive?: boolean };

export function WorldMap({ countries, mappedAuthors, interactive = true }: Props) {
  const [view, setView] = useState(FULL);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ from: typeof FULL; x: number; y: number; spread: number } | null>(null);
  const { tip, tooltip, hide } = useTooltip();

  // Log scale, so one dominant country doesn't flatten all the others.
  const max = Math.max(2, ...countries.map(c => c.count));
  const scale = (n: number) => Math.log(n) / Math.log(max);
  // Same three stops and color space as the .map-key gradient, so they always match.
  const heat = (n: number) => {
    const t = scale(n);
    const [from, to, pct] = t < 0.5 ? ['low', 'mid', t * 200] : ['mid', 'high', (t - 0.5) * 200];
    return `color-mix(in oklab, var(--heat-${to}) ${(pct as number).toFixed(1)}%, var(--heat-${from}))`;
  };
  const keyTicks = [1, 2, 5, 10, 20, 50, 100, 200, 500].filter(n => n < max && scale(n) < 0.88).concat(max);
  const counts = new Map(countries.map(c => [c.iso, c.count]));
  const ranked = countries
    .map(c => ({ ...c, name: countryName(c.iso) }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const clamp = ({ x, y, w }: typeof FULL) => {
    const width = Math.min(W, Math.max(W / MAX_ZOOM, w));
    const height = (width * H) / W;
    return { w: width, x: Math.max(0, Math.min(W - width, x)), y: Math.max(0, Math.min(H - height, y)) };
  };
  const zoom = (factor: number) => setView(v => {
    const w = v.w / factor;
    return clamp({ w, x: v.x + (v.w - w) / 2, y: v.y + ((v.w - w) * H) / W / 2 });
  });
  const zoomed = view.w < W - 0.01;

  // Dragging with one pointer and pinching with two are the same thing: keep the spot
  // that was between the fingers there, and scale by how far they moved apart.
  const measure = () => {
    const [a, b = a] = [...pointers.current.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, spread: Math.hypot(a.x - b.x, a.y - b.y) };
  };
  const startGesture = () => { gesture.current = pointers.current.size > 0 ? { from: view, ...measure() } : null; };
  const endPointer = (e: PointerEvent) => { if (pointers.current.delete(e.pointerId)) startGesture(); };
  const gestures = {
    onPointerDown: (e: JSX.TargetedPointerEvent<SVGSVGElement>) => {
      if (pointers.current.size === 2) return;
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      startGesture();
      if (zoomed || pointers.current.size === 2) e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: JSX.TargetedPointerEvent<SVGSVGElement>) => {
      const g = gesture.current;
      if (!g || !pointers.current.has(e.pointerId)) return;
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!zoomed && pointers.current.size < 2) return;
      const now = measure();
      const box = e.currentTarget.getBoundingClientRect();
      const w = Math.min(W, Math.max(W / MAX_ZOOM, g.from.w * (g.spread > 0 ? g.spread / Math.max(now.spread, 1) : 1)));
      const at = (from: number, size: number, start: number, end: number) => from + start * g.from.w * size - end * w * size;
      setView(clamp({
        w,
        x: at(g.from.x, 1, (g.x - box.left) / box.width, (now.x - box.left) / box.width),
        y: at(g.from.y, H / W, (g.y - box.top) / box.height, (now.y - box.top) / box.height),
      }));
      hide();
    },
    onPointerUp: endPointer,
    onPointerCancel: endPointer,
    // Mouse only: an uncaptured mouse can leave the map with the button down.
    onPointerLeave: (e: PointerEvent) => { if (e.pointerType === 'mouse') endPointer(e); },
    onDblClick: () => setView(FULL),
    // Keeps the page from scrolling along with a pinch.
    onTouchMove: (e: TouchEvent) => { if (e.touches.length === 2 && e.cancelable) e.preventDefault(); },
  };

  return (
    <>
      {interactive && (
        <div class="map-controls">
          {zoomed && <button type="button" onClick={() => setView(FULL)}>Reset</button>}
          <button type="button" aria-label="Zoom in" onClick={() => zoom(1.5)}>+</button>
          <button type="button" aria-label="Zoom out" onClick={() => zoom(1 / 1.5)}>−</button>
        </div>
      )}
      <svg
        class={`world-map ${zoomed ? 'zoomed' : ''}`}
        viewBox={`${view.x} ${view.y} ${view.w} ${(view.w * H) / W}`}
        role="img"
        aria-label={`World map: ${ranked.slice(0, 5).map(c => `${c.name} ${c.count}`).join(', ')}`}
        {...(interactive ? gestures : {})}
      >
        {world.locations.map(({ id, name, path }) => {
          const n = counts.get(id) ?? 0;
          return (
            <path
              key={id}
              d={path}
              class={n > 0 ? 'has-authors' : undefined}
              style={n > 0 ? { fill: heat(n) } : undefined}
              {...(interactive ? tip(`${name}: ${plural(n, 'author', 'authors')}`) : {})}
            />
          );
        })}
      </svg>
      <p class="map-credit">
        Map: <a href="https://mapsvg.com/maps/world" target="_blank" rel="noreferrer">MapSVG</a> via{' '}
        <a href="https://github.com/VictorCazanave/svg-maps" target="_blank" rel="noreferrer">svg-maps</a>,{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>
      </p>
      <div class="map-footer">
        <p class="map-summary mono">{plural(mappedAuthors, 'author', 'authors')} across {plural(countries.length, 'country', 'countries')}</p>
        <div class="map-key" role="img" aria-label={`Color scale from 1 to ${max} authors`}>
          <div class="map-key-bar" />
          <div class="map-key-ticks">
            {keyTicks.map(n => <span key={n} style={{ left: `${scale(n) * 100}%` }}>{n}</span>)}
          </div>
        </div>
      </div>
      {interactive && (
        <details class="panel">
          <summary><Globe size="0.9rem" aria-hidden="true" /> Countries ranked <ChevronRight class="chevron" size="0.9rem" aria-hidden="true" /></summary>
          <ol class="country-list">
            {ranked.map(c => (
              <li key={c.iso}>
                <span class="swatch" style={{ background: heat(c.count) }} />
                <span class="country-name">{c.name}</span>
                <span class="mono">{c.count}</span>
              </li>
            ))}
          </ol>
        </details>
      )}
      {interactive && tooltip}
    </>
  );
}
