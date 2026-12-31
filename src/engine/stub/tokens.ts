import type { Word } from './types.ts'

export type Num = { value: number; places: number; money: boolean; word: Word; row: number }
export type Row = { words: Word[]; y0: number; y1: number; page: number; text: string }

/** Read a printed number: 1,234.50  (12.30)  97.29-  -4  $5.00  .02575951 */
export function toNumber(raw: string): { value: number; places: number } | null {
  let s = raw.trim().replace(/^[$|]+|[$|]+$/g, '').replace(/^US\$/i, '')
  let sign = 1
  if (/^\(.*\)$/.test(s)) { sign = -1; s = s.slice(1, -1) }
  if (/-$/.test(s)) { sign = -1; s = s.slice(0, -1) }
  if (/^[-\u2212]/.test(s)) { sign = -1; s = s.slice(1) }
  s = s.replace(/^\$/, '').trim()
  if (/CR$/.test(s)) { sign = -1; s = s.slice(0, -2) }
  if (!/^(\d{1,3}(,\d{3})+|\d+)?(\.\d+)?$/.test(s) || !/\d/.test(s)) return null
  return { value: sign * Number(s.replace(/,/g, '')) || 0, places: s.includes('.') ? s.split('.')[1]!.length : 0 }
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const pad = (n: number) => String(n).padStart(2, '0')
const year = (y: string) => (y.length === 2 ? 2000 + Number(y) : Number(y))

/** A sale month such as 10/20, 10/2026, 2026-10, Oct 26, Oct-2026, 10/01/2026 (first or last day of a month). */
export function toMonth(raw: string): string | null {
  const s = raw.trim().replace(/[.,]$/, '')
  let m = /^(\d{1,2})[/-](\d{2}|\d{4})$/.exec(s)
  if (m && +m[1]! >= 1 && +m[1]! <= 12) return `${year(m[2]!)}-${pad(+m[1]!)}`
  m = /^(\d{4})[/-](\d{1,2})(?:[/-]\d{1,2})?$/.exec(s)
  if (m && +m[2]! >= 1 && +m[2]! <= 12 && +m[1]! > 1950) return `${m[1]}-${pad(+m[2]!)}`
  m = /^(\d{1,2})[/-]\d{1,2}[/-](\d{2}|\d{4})$/.exec(s)
  if (m && +m[1]! >= 1 && +m[1]! <= 12) return `${year(m[2]!)}-${pad(+m[1]!)}`
  m = /^([a-z]{3})[a-z]*\.?[ '/-]*(\d{2}|\d{4})$/i.exec(s)
  if (m) { const i = MONTHS.indexOf(m[1]!.toLowerCase()); if (i >= 0) return `${year(m[2]!)}-${pad(i + 1)}` }
  return null
}

/** A full date such as 12/24/2026 or Dec 24, 2026. */
export function toDate(raw: string): string | null {
  let m = /(\d{1,2})[/-](\d{1,2})[/-](\d{4}|\d{2})(?!\d)/.exec(raw)
  if (m && +m[1]! >= 1 && +m[1]! <= 12 && +m[2]! >= 1 && +m[2]! <= 31) return `${year(m[3]!)}-${pad(+m[1]!)}-${pad(+m[2]!)}`
  m = /(\d{4})-(\d{2})-(\d{2})/.exec(raw)
  if (m) return m[0]
  m = /([a-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4})/i.exec(raw)
  if (m) { const i = MONTHS.indexOf(m[1]!.toLowerCase()); if (i >= 0) return `${m[3]}-${pad(i + 1)}-${pad(+m[2]!)}` }
  return null
}

/** Put words into printed rows, top to bottom, left to right. */
export function toRows(words: Word[]): Row[] {
  const rows: Row[] = []
  for (const w of [...words].sort((a, b) => a.page - b.page || (a.y0 + a.y1) - (b.y0 + b.y1))) {
    const mid = (w.y0 + w.y1) / 2
    const near = rows.slice(-4).filter((r) => r.page === w.page && mid > r.y0 && mid < r.y1 && Math.abs(mid - (r.y0 + r.y1) / 2) < 0.6 * Math.min(w.y1 - w.y0, r.y1 - r.y0))
    const row = near.at(-1)
    if (row) row.words.push(w)
    else rows.push({ words: [w], y0: w.y0, y1: w.y1, page: w.page, text: '' })
  }
  for (const r of rows) { r.words = join(r.words.sort((a, b) => a.x0 - b.x0)); r.text = r.words.map((w) => w.text).join(' ') }
  return rows
}

/** "Oct" "2026" and "97.29" "-" are one thing each, printed in two pieces. */
function join(words: Word[]): Word[] {
  const out: Word[] = []
  for (const w of words) {
    const last = out.at(-1), gap = last ? w.x0 - last.x1 : Infinity, h = w.y1 - w.y0
    const put = (text: string) => { out[out.length - 1] = { ...last!, text, x1: w.x1, y0: Math.min(last!.y0, w.y0), y1: Math.max(last!.y1, w.y1), sure: Math.min(last!.sure ?? 1, w.sure ?? 1) } }
    if (last && gap < h * 0.8 && /^[a-z]{3,9}\.?$/i.test(last.text) && /^'?\d{2,4}$/.test(w.text) && toMonth(`${last.text} ${w.text}`)) put(`${last.text} ${w.text}`)
    else if (last && gap < h * 0.5 && w.text === '-' && toNumber(last.text)) put(`${last.text}-`)
    else if (last && gap < h * 0.5 && /^[$(-]$/.test(last.text) && toNumber(w.text.replace(/\)$/, ''))) put(last.text + w.text)
    else out.push(w)
  }
  return out
}

export function numbersIn(rows: Row[], from = 0): Num[] {
  return rows.flatMap((r, i) => r.words.flatMap((word) => {
    const n = toNumber(word.text)
    return n && !toMonth(word.text) ? [{ ...n, money: n.places === 2, word, row: from + i }] : []
  }))
}
