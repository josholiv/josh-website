/** Smallest "nice" step (1, 2, 2.5, 5 x 10^n) that is at least `raw`. */
export function niceStep(raw: number): number {
  if (raw <= 1) return 1;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].find(n => mag * n >= raw)! * mag;
  return Math.max(1, Math.round(step));
}

export function ticks(lo: number, hi: number, target: number): number[] {
  const step = niceStep((hi - lo) / target);
  const out: number[] = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) out.push(t);
  return out;
}

/** Box plot numbers and a Gaussian kernel density. `values` must be sorted ascending. */
export function distribution(values: number[]) {
  const n = values.length;
  const min = values[0];
  const max = values[n - 1];
  const q = (p: number) => values[Math.floor(n * p)];
  const [q1, median, q3] = [q(0.25), q(0.5), q(0.75)];
  const iqr = q3 - q1;
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(values.reduce((s, v) => s + (v - mean) ** 2, 0) / n);
  const bandwidth = Math.max(sd * 1.06 * n ** -0.2, 1);
  const at = (x: number) => values.reduce((s, v) => s + Math.exp(-0.5 * ((x - v) / bandwidth) ** 2), 0);

  const SAMPLES = 150;
  const curve = Array.from({ length: SAMPLES + 1 }, (_, i) => {
    const value = min + (i / SAMPLES) * (max - min);
    return { value, density: at(value) };
  });
  const peak = Math.max(...curve.map(p => p.density));
  const pad = Math.max((max - min) * 0.05, 1);
  return {
    q1, median, q3,
    whiskerLo: Math.max(min, q1 - 1.5 * iqr),
    whiskerHi: Math.min(max, q3 + 1.5 * iqr),
    curve: curve.map(p => ({ value: p.value, density: p.density / peak })),
    domain: [min - pad, max + pad] as [number, number],
  };
}

/** For axes that go back before year 1. */
export const formatYearEra = (y: number) => (y < 0 ? formatYear(y) : `${Math.round(y)} CE`);

export const formatYear = (y: number) => (y < 0 ? `${Math.abs(Math.round(y))} BCE` : `${Math.round(y)}`);
