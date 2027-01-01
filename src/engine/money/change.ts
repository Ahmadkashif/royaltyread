import { cents } from './month.ts'
import type { Check, Paid, Product } from './types.ts'

export type Reason = 'volume' | 'price' | 'share' | 'taxes' | 'deductions' | 'started' | 'stopped' | 'corrections' | 'unclear' | 'other'
export type Part = { reason: Reason; lease: string; product: Product | null; amount: number; before: number | null; after: number | null; months: [number, number]; lines: string[] }
export type Change = { from: number; to: number; difference: number; parts: Part[] }

const sum = (ls: Paid[], f: (l: Paid) => number | null) => ls.reduce((t, l) => t + (f(l) ?? 0), 0)
const charge = (kind: string) => (l: Paid) => l.charges.filter((c) => c.kind === kind).reduce((t, c) => t + c.amount, 0)
const months = (ls: Paid[]) => new Set(ls.map((l) => l.month)).size
const whole = (l: Paid) => l.volume !== null && l.volume !== 0 && l.ownerGross !== null && l.decimal !== null && l.decimal !== 0 && l.ownerNet !== null

/** What one payer paid on one day. Two checks of one day are looked at together, because neither came before the other. */
export type PayDay = Check & { of: Check[] }
export function payDays(checks: Check[]): PayDay[] {
  const days = new Map<string, Check[]>()
  for (const c of checks) (days.get(c.date) ?? days.set(c.date, []).get(c.date)!).push(c)
  return [...days.values()].map((of) => (of.length === 1 ? { ...of[0]!, of } : { ...of[0]!, id: of.map((c) => c.id).join(' '), total: cents(of.reduce((t, c) => t + c.total, 0)), other: of.flatMap((c) => c.other), lines: of.flatMap((c) => c.lines), of })).sort((a, b) => a.date.localeCompare(b.date))
}

/**
 * Why this check differs from the one before. The parts always add up to the difference, to the cent.
 * `earlier` is every older check from the payer, so that a second payment for a month already paid is called a correction.
 */
export function explain(now: Check, before: Check, earlier: Check[] = [before]): Change {
  const parts: Part[] = []
  const keyOf = (l: Paid) => `${l.lease}\n${l.product}`
  const paid = (checks: Check[]) => { const m = new Map<string, Set<string>>(); for (const c of checks) for (const l of c.lines) (m.get(keyOf(l)) ?? m.set(keyOf(l), new Set()).get(keyOf(l))!).add(l.month); return m }
  const seen = paid(earlier.filter((c) => c.date < now.date || c.id === before.id)), seenBefore = paid(earlier.filter((c) => c.date < before.date && c.id !== before.id))
  const split = (ls: Paid[], old: Map<string, Set<string>>) => { const fix: Paid[] = [], own: Paid[] = []; for (const l of ls) (old.get(keyOf(l))?.has(l.month) || (l.volume ?? 0) < 0 || (l.ownerNet ?? 0) < 0 ? fix : own).push(l); return { fix, own } }
  const a = split(before.lines, seenBefore), b = split(now.lines, seen)

  for (const key of new Set([...a.own, ...b.own].map(keyOf))) {
    const x = a.own.filter((l) => keyOf(l) === key), y = b.own.filter((l) => keyOf(l) === key)
    const [lease, product] = key.split('\n') as [string, Product]
    const base = { lease, product, months: [months(x), months(y)] as [number, number], lines: [...x, ...y].map((l) => l.id) }
    const net0 = cents(sum(x, (l) => l.ownerNet)), net1 = cents(sum(y, (l) => l.ownerNet))
    const add = (reason: Reason, amount: number, was: number | null, is: number | null) => { if (Math.abs(amount) >= 0.005) parts.push({ ...base, reason, amount: cents(amount), before: was, after: is }) }
    if (!x.length) { add('started', net1, 0, net1); continue }
    if (!y.length) { add('stopped', -net0, net0, 0); continue }
    if (![...x, ...y].every(whole)) { add('unclear', net1 - net0, net0, net1); continue }
    const side = (ls: Paid[]) => { const v = sum(ls, (l) => l.volume), og = cents(sum(ls, (l) => l.ownerGross)), g = sum(ls, (l) => l.ownerGross! / l.decimal!); return { v, og, p: g / v, d: og / g, t: cents(sum(ls, charge('tax'))), c: cents(sum(ls, charge('deduction'))), named: [...new Set(ls.map((l) => l.decimal))] } }
    const p = side(x), q = side(y)
    const sameShare = p.named.length === 1 && q.named.length === 1 && p.named[0] === q.named[0]
    const byVolume = cents((q.v - p.v) * p.p * p.d)
    const byShare = sameShare ? 0 : cents((q.d - p.d) * q.v * q.p)
    add('volume', byVolume, p.v, q.v)
    // Price takes the rounding, so the parts add up exactly.
    add('price', q.og - p.og - byVolume - byShare, p.p, q.p)
    add('share', byShare, p.named.length === 1 ? p.named[0]! : p.d, q.named.length === 1 ? q.named[0]! : q.d)
    add('taxes', -(q.t - p.t), p.t, q.t)
    add('deductions', -(q.c - p.c), p.c, q.c)
    // Taxes, deductions and net can disagree with your share by a cent or two on the page itself.
    const rest = cents(net1 - net0 - (q.og - p.og) + (q.t - p.t) + (q.c - p.c))
    if (Math.abs(rest) >= 0.005) add('unclear', rest, null, null)
  }
  for (const lease of new Set([...a.fix, ...b.fix].map((l) => l.lease))) {
    const x = a.fix.filter((l) => l.lease === lease), y = b.fix.filter((l) => l.lease === lease)
    const n0 = cents(sum(x, (l) => l.ownerNet)), n1 = cents(sum(y, (l) => l.ownerNet))
    if (Math.abs(n1 - n0) >= 0.005) parts.push({ reason: 'corrections', lease, product: null, amount: cents(n1 - n0), before: n0, after: n1, months: [months(x), months(y)], lines: [...x, ...y].map((l) => l.id) })
  }
  const difference = cents(now.total - before.total)
  const left = cents(difference - parts.reduce((t, p) => t + p.amount, 0))
  if (Math.abs(left) >= 0.005) {
    const o = (c: Check) => cents(c.other.reduce((t, x) => t + x.amount, 0))
    parts.push({ reason: 'other', lease: '', product: null, amount: left, before: o(before), after: o(now), months: [0, 0], lines: [] })
  }
  return { from: before.total, to: now.total, difference, parts: parts.sort((m, n) => Math.abs(n.amount) - Math.abs(m.amount)) }
}

/** One line for each reason, over all leases, for the picture at the top. */
export function byReason(c: Change) {
  const m = new Map<Reason, number>()
  for (const p of c.parts) m.set(p.reason, cents((m.get(p.reason) ?? 0) + p.amount))
  return [...m].map(([reason, amount]) => ({ reason, amount })).filter((x) => x.amount !== 0).sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))
}
