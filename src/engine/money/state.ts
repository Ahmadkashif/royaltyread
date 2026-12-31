import type { Paid, Product } from './types.ts'
import { say } from './month.ts'

export type StateLease = { leaseId: string; name: string; code: string; api: string; field: string; operator: string; county: string; legal: string }
export type StateFigure = { leaseId: string; month: string; product: 'oil' | 'gas'; volume: number }
export type StateFile = { leases: StateLease[]; figures: StateFigure[]; skipped: { old: number; unreadable: number } }
export class NotThatFile extends Error {}

/** Split one line of comma-separated text, with or without quotes. */
export function csvLine(line: string) {
  const out: string[] = []; let cell = '', quoted = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]!
    if (quoted) { if (c === '"') { if (line[i + 1] === '"') { cell += '"'; i++ } else quoted = false } else cell += c }
    else if (c === '"' && !cell.trim()) { quoted = true; cell = '' }
    else if (c === ',') { out.push(cell.trim()); cell = '' }
    else cell += c
  }
  return [...out, cell.trim()]
}

export const MAX_LEASES = 200
/**
 * Read a production file saved from the Kansas Geological Survey's lease page.
 * The columns follow the survey's open page "Format for archives of production data".
 * Figures before 1987 come under another company's licence, so they are left out.
 */
export function readStateFile(text: string): StateFile {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/)
  const at = lines.slice(0, 20).findIndex((l) => /lease/i.test(l) && /month/i.test(l) && /production/i.test(l))
  if (at < 0) throw new NotThatFile('This does not look like a production file from the Kansas Geological Survey. Its first row should name the columns, such as LEASE, MONTH-YEAR and PRODUCTION.')
  const head = csvLine(lines[at]!).map((h) => h.toUpperCase().replace(/[^A-Z]/g, ''))
  const col = (...names: string[]) => head.findIndex((h) => names.includes(h))
  const c = { id: col('LEASEKID', 'KID'), name: col('LEASE', 'LEASENAME'), code: col('DORCODE'), api: col('APINUMBER'), field: col('FIELD'), op: col('OPERATOR'), county: col('COUNTY'), twn: col('TOWNSHIP'), td: col('TWNDIR'), rng: col('RANGE'), rd: col('RANGEDIR'), sec: col('SECTION'), spot: col('SPOT'), month: col('MONTHYEAR'), product: col('PRODUCT'), volume: col('PRODUCTION') }
  for (const [k, name] of [['name', 'LEASE'], ['month', 'MONTH-YEAR'], ['product', 'PRODUCT'], ['volume', 'PRODUCTION']] as const) if (c[k] < 0) throw new NotThatFile(`The ${name} column is missing from this file.`)
  const leases = new Map<string, StateLease>(), figures = new Map<string, StateFigure>(), skipped = { old: 0, unreadable: 0 }
  for (const line of lines.slice(at + 1)) {
    if (!line.trim()) continue
    const f = csvLine(line), get = (i: number) => (i >= 0 ? f[i] ?? '' : '')
    const m = /^(-?\d{1,2})\s*[-/]\s*(\d{4})$/.exec(get(c.month)), product = get(c.product).toUpperCase()[0], raw = get(c.volume).replace(/,/g, ''), volume = Number(raw)
    if (!m || !raw || !Number.isFinite(volume) || volume < 0 || (product !== 'O' && product !== 'G') || Number(m[1]) > 12) { skipped.unreadable++; continue }
    if (Number(m[1]) < 1) continue // yearly and starting totals
    if (Number(m[2]) < 1987) { skipped.old++; continue }
    const leaseId = get(c.id) || get(c.code) || `${get(c.name)} ${get(c.county)}`
    if (!leases.has(leaseId)) {
      if (leases.size >= MAX_LEASES) throw new NotThatFile(`This file has more than ${MAX_LEASES} leases. On the survey's website, open the page of your own lease and save that file.`)
      const t = get(c.twn), r = get(c.rng)
      leases.set(leaseId, { leaseId, name: get(c.name), code: get(c.code), api: get(c.api), field: get(c.field), operator: get(c.op), county: get(c.county), legal: t && r ? `${get(c.spot)} Section ${get(c.sec)}, T${t}${get(c.td) || 'S'}, R${r}${get(c.rd)}`.trim() : '' })
    }
    const month = `${m[2]}-${m[1]!.padStart(2, '0')}`, p = product === 'O' ? 'oil' : 'gas', key = `${leaseId}|${month}|${p}`
    // A lease can report from more than one zone in a month.
    const had = figures.get(key)
    if (had) had.volume += volume; else figures.set(key, { leaseId, month, product: p, volume })
  }
  if (!leases.size) throw new NotThatFile('No monthly figures from 1987 or later were found in this file.')
  return { leases: [...leases.values()], figures: [...figures.values()], skipped }
}

const PLAIN: Record<string, string> = { TR: 'TRUST', TRST: 'TRUST', UT: 'UNIT', U: 'UNIT', EST: 'ESTATE', FAM: 'FAMILY', FMLY: 'FAMILY', BROS: 'BROTHERS', ET: '', AL: '', LEASE: '', LSE: '', WELL: '', NO: '', THE: '', OF: '' }
export const nameWords = (s: string) => s.toUpperCase().replace(/['’.]/g, '').replace(/([A-Z])(\d)/g, '$1 $2').replace(/(\d)([A-Z])/g, '$1 $2').split(/[^A-Z0-9]+/).map((w) => PLAIN[w] ?? w).filter(Boolean)
/** 0 to 1: shared pairs of letters, so that a misspelt name still counts. */
export function alike(a: string, b: string) {
  const pairs = (s: string) => { const t = ` ${s} `, m = new Map<string, number>(); for (let i = 0; i < t.length - 1; i++) m.set(t.slice(i, i + 2), (m.get(t.slice(i, i + 2)) ?? 0) + 1); return m }
  const x = pairs(a), y = pairs(b); let same = 0, all = 0
  for (const [k, n] of x) { same += Math.min(n, y.get(k) ?? 0); all += n }
  for (const n of y.values()) all += n
  return all ? (2 * same) / all : 0
}

export type Match = { lease: StateLease; score: number; reasons: string[]; against: string[]; close: number; tried: number }
/** Which state lease a property on the statement may be. It only suggests: a person decides. */
export function suggest(property: { name: string; county: string }, paid: Pick<Paid, 'month' | 'product' | 'volume'>[], leases: StateLease[], figures: StateFigure[]): Match[] {
  const words = nameWords(property.name)
  const sold = new Map<string, { month: string; product: Product; volume: number }>()
  for (const l of paid) if (l.volume !== null && (l.product === 'oil' || l.product === 'gas')) { const k = `${l.month}|${l.product}`, had = sold.get(k); if (had) had.volume += l.volume; else sold.set(k, { month: l.month, product: l.product, volume: l.volume }) }
  return leases.map((lease) => {
    const theirs = nameWords(lease.name), reasons: string[] = [], against: string[] = []
    const name = alike(words.join(' '), theirs.join(' '))
    if (words.join(' ') === theirs.join(' ')) reasons.push('Same name'); else if (name >= 0.6) reasons.push(`Similar name: ${lease.name}`); else against.push(`Different name: ${lease.name}`)
    const nums = (w: string[]) => w.filter((x) => /\d/.test(x) || x.length === 1).join(' ')
    if (nums(words) !== nums(theirs) && name < 1) against.push('The letters or numbers after the name differ')
    let county = 0
    if (property.county && lease.county) { if (alike(property.county.toUpperCase(), lease.county.toUpperCase()) > 0.8) { county = 0.15; reasons.push(`Same county: ${lease.county}`) } else { county = -0.3; against.push(`Different county: ${lease.county}`) } }
    let close = 0, tried = 0
    for (const s of sold.values()) { const f = figures.find((f) => f.leaseId === lease.leaseId && f.month === s.month && f.product === s.product); if (!f || f.volume <= 0) continue; tried++; if (Math.abs(s.volume - f.volume) / f.volume <= 0.1) close++ }
    if (tried) (close / tried >= 0.5 ? reasons : against).push(`Volumes within 10% in ${close} of ${tried} month${tried === 1 ? '' : 's'}`)
    return { lease, reasons, against, close, tried, score: Math.max(0, Math.min(1, 0.6 * name + county + (nums(words) === nums(theirs) ? 0.05 : -0.1) + (tried ? 0.3 * (close / tried) - 0.05 : 0))) }
  }).filter((m) => m.score >= 0.35).sort((a, b) => b.score - a.score).slice(0, 5)
}

export type Compared = { month: string; product: 'oil' | 'gas'; paid: number | null; state: number | null; lines: string[] }
/** What you were paid for and what the state has, month by month, for a lease the owner has confirmed. */
export function compare(paid: Paid[], figures: Omit<StateFigure, 'leaseId'>[]): Compared[] {
  const rows = new Map<string, Compared>()
  const row = (month: string, product: 'oil' | 'gas') => rows.get(`${month}|${product}`) ?? rows.set(`${month}|${product}`, { month, product, paid: null, state: null, lines: [] }).get(`${month}|${product}`)!
  for (const l of paid) if ((l.product === 'oil' || l.product === 'gas') && l.volume !== null) { const r = row(l.month, l.product); r.paid = Math.round(((r.paid ?? 0) + l.volume) * 100) / 100; r.lines.push(l.id) }
  const sold = [...rows.values()], first = sold.map((r) => r.month).sort()[0], last = sold.map((r) => r.month).sort().at(-1), kinds = new Set(sold.map((r) => r.product))
  if (!first || !last) return []
  for (const f of figures) if (f.month >= first && f.month <= last && kinds.has(f.product)) { const r = row(f.month, f.product); r.state = (r.state ?? 0) + f.volume }
  return [...rows.values()].sort((a, b) => a.product.localeCompare(b.product) || a.month.localeCompare(b.month))
}
export const spanText = (months: string[]) => { const s = [...new Set(months)].sort(); return s.length === 1 ? say(s[0]!) : `${say(s[0]!)} to ${say(s.at(-1)!)}` }
