import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { distribution, ticks as makeTicks } from './lib/plot';
import type { Point } from './lib/stats';
import { useTooltip } from './tooltip';

const CLOUD_BASE = 90;
const CLOUD_H = 80;
const BOX_Y = 105;
const BOX_H = 32;
const DOT_Y = 173;
const AXIS_Y = 209;
const HEIGHT = 262;
const PAD = 10;
// Rough width of one character of axis text, as a share of its size and in pixels.
const CHAR_EM = 0.62;
const CHAR_PX = 9;

// Deterministic, so dots don't jump around between renders.
const jitter = (i: number) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
};

interface Props {
  points: Point[];
  label: string;
  format?: (n: number) => string;
  /** Where the axis stops, unless a point lies beyond it (e.g. the current year). */
  max?: number;
  /** Where the axis starts at the earliest (e.g. 0 for page counts). */
  min?: number;
  interactive?: boolean;
}

export function Raincloud({ points, label, format = n => String(Math.round(n)), max = Infinity, min = -Infinity, interactive = true }: Props) {
  const ref = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(600);
  const dist = useMemo(() => distribution(points.map(p => p.value)), [points]);
  const domain = useMemo<[number, number]>(
    () => [Math.max(dist.domain[0], min), Math.min(dist.domain[1], Math.max(max, ...points.map(p => p.value)))],
    [dist, points, max, min],
  );
  const [range, setRange] = useState(domain);
  const { tip, tooltip, hide } = useTooltip();
  const drag = useRef<{ x: number; from: [number, number] } | null>(null);

  useEffect(() => setRange(domain), [domain]);
  // Draw at the rendered size, so text and dots stay the same size on any screen.
  useLayoutEffect(() => {
    const svg = ref.current!;
    const measure = () => svg.clientWidth > 0 && setWidth(svg.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);

  const [lo, hi] = range;
  const x = (v: number) => PAD + ((v - lo) / (hi - lo)) * (width - 2 * PAD);
  const visible = (v: number) => v >= lo && v <= hi;
  const { curve, q1, q3, median, whiskerLo, whiskerHi } = dist;
  const cloud = [
    `M${x(curve[0].value)} ${CLOUD_BASE}`,
    ...curve.map(p => `L${x(p.value).toFixed(1)} ${(CLOUD_BASE - p.density * CLOUD_H).toFixed(1)}`),
    `L${x(curve[curve.length - 1].value)} ${CLOUD_BASE}Z`,
  ].join('');
  const mid = BOX_Y + BOX_H / 2;
  // The page and the share image can show the same plot at different widths. Not random,
  // because the server and the browser have to come up with the same id.
  const clipId = `rc-${label.replace(/\W+/g, '-')}${interactive ? '' : '-image'}`;
  const summary = `Median ${format(median)}, middle half ${format(q1)} to ${format(q3)}`;

  const details = [
    `Median: ${format(median)}`,
    `Q1: ${format(q1)}`,
    `Q3: ${format(q3)}`,
    `IQR: ${Math.round(q3 - q1)}`,
    `Whiskers: ${format(whiskerLo)} – ${format(whiskerHi)}`,
  ].join('\n');
  const zoomed = lo > domain[0] || hi < domain[1];

  const pan = (e: PointerEvent) => {
    if (!drag.current) return;
    const { x: startX, from: [a, b] } = drag.current;
    const span = b - a;
    const next = a - ((e.clientX - startX) / (width - 2 * PAD)) * span;
    const start = Math.max(domain[0], Math.min(domain[1] - span, next));
    setRange([start, start + span]);
    hide();
  };
  const endPan = () => { drag.current = null; };

  const setBound = (i: 0 | 1, raw: string) => {
    const n = Number(raw);
    if (raw.trim() === '' || !Number.isFinite(n)) return;
    const next: [number, number] = [...range];
    next[i] = Math.max(domain[0], Math.min(domain[1], n));
    if (next[0] < next[1]) setRange(next);
  };

  return (
    <>
      <svg
        ref={ref}
        class={interactive && zoomed ? 'raincloud zoomed' : 'raincloud'}
        viewBox={`0 0 ${width} ${HEIGHT}`}
        height={HEIGHT}
        role="img"
        aria-label={`Distribution of ${label}. ${summary}.`}
        onPointerDown={e => {
          if (!interactive || !zoomed || !e.isPrimary) return;
          drag.current = { x: e.clientX, from: range };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={pan}
        onPointerUp={endPan}
        onPointerCancel={endPan}
        onDblClick={() => interactive && setRange(domain)}
      >
        <clipPath id={clipId}><rect x={PAD - 6} y={0} width={width - 2 * PAD + 12} height={AXIS_Y} /></clipPath>
        <g clip-path={`url(#${clipId})`}>
          <path d={cloud} class="rc-cloud" />
          <g class="rc-whisker">
            <line x1={x(whiskerLo)} x2={x(q1)} y1={mid} y2={mid} />
            <line x1={x(q3)} x2={x(whiskerHi)} y1={mid} y2={mid} />
            {[whiskerLo, whiskerHi].map((v, i) => <line key={i} x1={x(v)} x2={x(v)} y1={BOX_Y + 3} y2={BOX_Y + BOX_H - 3} />)}
          </g>
          <rect x={x(q1)} y={BOX_Y} width={Math.max(x(q3) - x(q1), 2)} height={BOX_H} class="rc-box" />
          <line x1={x(median)} x2={x(median)} y1={BOX_Y} y2={BOX_Y + BOX_H} class="rc-median" />
          <rect x={x(whiskerLo)} y={BOX_Y} width={Math.max(x(whiskerHi) - x(whiskerLo), 4)} height={BOX_H} class="rc-hit" {...tip(details)} />
          {points.map((p, i) => visible(p.value) && (
            <circle
              key={i}
              cx={x(p.value)}
              cy={DOT_Y + jitter(i) * 21}
              r={5.5}
              class={p.value < whiskerLo || p.value > whiskerHi ? 'rc-dot rc-outlier' : 'rc-dot'}
              {...tip(`${p.title} (${format(p.value)})`)}
            />
          ))}
        </g>
        <line x1={PAD} x2={width - PAD} y1={AXIS_Y} y2={AXIS_Y} class="rc-axis" />
        {makeTicks(lo, hi, width < 400 ? 4 : 6).map(t => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={AXIS_Y} y2={AXIS_Y + 4} class="rc-axis" />
            <text x={Math.min(x(t), width - (format(t).length * CHAR_PX) / 2)} y={AXIS_Y + 20}>{format(t)}</text>
          </g>
        ))}
        <text x={width / 2} y={AXIS_Y + 46} class="rc-label" style={{ fontSize: `min(0.8rem, ${(width / (label.length * CHAR_EM)).toFixed(1)}px)` }}>{label}</text>
      </svg>
      {interactive && (
        <div class="range">
          <input type="number" aria-label={`Lowest ${label} shown`} value={Math.round(lo)} onChange={e => setBound(0, e.currentTarget.value)} />
          <span>–</span>
          <input type="number" aria-label={`Highest ${label} shown`} value={Math.round(hi)} onChange={e => setBound(1, e.currentTarget.value)} />
          <button type="button" onClick={() => setRange(domain)}>Reset</button>
        </div>
      )}
      {interactive && tooltip}
    </>
  );
}
