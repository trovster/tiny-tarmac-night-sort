/** An easier night, the same one for everybody today, or a faster one. */
export type Mode = 'night' | 'rota' | 'peak'

const NS = 'tt-night'
export interface Best { total: number; stars: boolean[]; date?: string }

function read<T>(key: string, fallback: T, valid: (v: T) => boolean): T {
  try {
    const v = localStorage.getItem(`${NS}:${key}`), value = v === null ? fallback : JSON.parse(v) as T
    return valid(value) ? value : fallback
  } catch { return fallback }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(`${NS}:${key}`, JSON.stringify(value)) } catch { /* private mode or full: nothing to save to */ }
}
/** Today where the player is, as 2026-12-27. */
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const seedFor = (date: string) => Number(date.replaceAll('-', ''))

/** The best score, and every star ever earned. Tonight's rota starts again each day. */
export const loadBest = (mode: Mode) => {
  const best = read<Best | null>(`best:${mode}`, null, v => v === null || Number.isFinite(v?.total) && Array.isArray(v.stars) && v.stars.length === 3)
  return mode === 'rota' && best?.date !== today() ? null : best
}
export function saveBest(mode: Mode, total: number, stars: boolean[]) {
  const old = loadBest(mode), best = { total: Math.max(old?.total ?? 0, total), stars: stars.map((s, i) => s || !!old?.stars[i]), date: today() }
  write(`best:${mode}`, best)
  return { best: best.total, record: !!old && total > old.total }
}
export const loadMuted = () => read('muted', false, v => typeof v === 'boolean')
export const saveMuted = (on: boolean) => write('muted', on)
export const loadTaught = () => read('taught', false, v => typeof v === 'boolean')
export const saveTaught = () => write('taught', true)
