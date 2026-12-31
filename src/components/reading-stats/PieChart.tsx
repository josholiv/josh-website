import type { Count } from './lib/stats';

const R = 50;
const COLORS = ['var(--accent)', 'var(--accent-secondary)', 'var(--text-faint)'];

/** Pie chart with a legend. Slices start at 12 o'clock and run clockwise. */
export function PieChart({ data }: { data: Count[] }) {
  const total = data.reduce((n, d) => n + d.count, 0);
  let angle = -Math.PI / 2;
  const slices = data.map(({ label, count }, i) => {
    const frac = count / total;
    const [x1, y1] = [R * Math.cos(angle), R * Math.sin(angle)];
    angle += frac * 2 * Math.PI;
    const [x2, y2] = [R * Math.cos(angle), R * Math.sin(angle)];
    // A lone 100% slice can't be drawn as a single arc, so it becomes a circle.
    const d = frac >= 1 ? null : `M0 0 L${x1} ${y1} A${R} ${R} 0 ${frac > 0.5 ? 1 : 0} 1 ${x2} ${y2} Z`;
    return { label, count, pct: Math.round(frac * 100), d, color: COLORS[i % COLORS.length] };
  });

  return (
    <div class="pie-wrap">
      <svg class="pie" viewBox="-52 -52 104 104" role="img" aria-label={slices.map(s => `${s.label} ${s.pct}%`).join(', ')}>
        {slices.map(s => {
          const title = <title>{`${s.label}: ${s.count} (${s.pct}%)`}</title>;
          return s.d ? <path key={s.label} d={s.d} fill={s.color}>{title}</path> : <circle key={s.label} r={R} fill={s.color}>{title}</circle>;
        })}
      </svg>
      <ul class="pie-legend">
        {slices.map(s => (
          <li key={s.label}>
            <span class="swatch" style={{ background: s.color }} />
            {s.label} <span class="mono">{s.pct}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
