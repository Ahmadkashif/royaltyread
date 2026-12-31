import { addMonths, cents } from './month.ts'
import type { Check } from './types.ts'
export type YearRow = { payerId: string; lease: string; gross: number; taxes: number; deductions: number; net: number }
/** Totals for one calendar year, by the date of the check, as a 1099 counts them. */
export function year(checks: Check[], y: number) {
  const own = checks.filter((c) => c.date.startsWith(`${y}-`)), rows = new Map<string, YearRow>()
  for (const c of own) for (const l of c.lines) {
    const k = `${c.payerId}|${l.lease}`, r = rows.get(k) ?? rows.set(k, { payerId: c.payerId, lease: l.lease, gross: 0, taxes: 0, deductions: 0, net: 0 }).get(k)!
    r.gross += l.ownerGross ?? 0; r.net += l.ownerNet ?? 0
    for (const x of l.charges) if (x.kind === 'tax') r.taxes += x.amount; else r.deductions += x.amount
  }
  const tidy = [...rows.values()].map((r) => ({ ...r, gross: cents(r.gross), taxes: cents(r.taxes), deductions: cents(r.deductions), net: cents(r.net) }))
  const payers = [...new Set(own.map((c) => c.payerId))].map((payerId) => {
    const cs = own.filter((c) => c.payerId === payerId), rs = tidy.filter((r) => r.payerId === payerId), add = (f: (r: YearRow) => number) => cents(rs.reduce((t, r) => t + f(r), 0))
    const checksTotal = cents(cs.reduce((t, c) => t + c.total, 0)), other = cents(cs.reduce((t, c) => t + c.other.reduce((a, o) => a + o.amount, 0), 0)), net = add((r) => r.net)
    return { payerId, checks: cs.length, gross: add((r) => r.gross), taxes: add((r) => r.taxes), deductions: add((r) => r.deductions), net, other, checksTotal, unexplained: cents(checksTotal - net - other), quiet: quiet(cs, y) }
  })
  return { rows: tidy, payers }
}
/** Months with no check between the first and the last, when a payer pays most months. */
function quiet(cs: Check[], y: number) {
  const have = new Set(cs.map((c) => c.date.slice(0, 7))), s = [...have].sort(), out: string[] = []
  if (s.length < 4) return out
  for (let m = s[0]!; m <= s.at(-1)! && m.startsWith(String(y)); m = addMonths(m, 1)) if (!have.has(m)) out.push(m)
  return out.length < s.length ? out : []
}
