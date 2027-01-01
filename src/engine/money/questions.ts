import { addDays, addMonths, cents, count, daysFrom, lastDay, say, sayDay, usd } from './month.ts'
import { compare, spanText, type StateFigure } from './state.ts'
import { productName, unit, type Check, type Paid } from './types.ts'

export type Kind = 'sums' | 'total' | 'missing-item' | 'decimal' | 'state-volume' | 'missing-month' | 'new-deduction' | 'larger-deduction' | 'late' | 'correction' | 'price-gap'
/** Something worth asking about. It is a question with its evidence, never a finding of fault. */
export type Question = { key: string; kind: Kind; lease: string; title: string; why: string; note: string; lines: string[]; months: string[]; asks: Ask[] }
/** What K.S.A. 55-1622 lets an owner ask for. */
export type Ask = 'identity' | 'location' | 'field' | 'state-volumes' | 'deductions' | 'split-stream' | 'affiliates'

const ded = (l: Paid) => cents(l.charges.filter((c) => c.kind === 'deduction').reduce((t, c) => t + c.amount, 0))
const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)

export function questions(checks: Check[], names: Map<string, string>, state: Map<string, Omit<StateFigure, 'leaseId'>[]>): Question[] {
  const out: Question[] = []
  const inOrder = [...checks].sort((a, b) => a.date.localeCompare(b.date))
  const all = inOrder.flatMap((c) => c.lines)
  const named = (id: string) => names.get(id) ?? 'this property'

  for (const c of inOrder) {
    const added = cents(c.lines.reduce((t, l) => t + (l.ownerNet ?? 0), 0) + c.other.reduce((t, o) => t + o.amount, 0))
    if (c.lines.length && Math.abs(added - c.total) > 0.011 + 0.001 * c.lines.length) out.push({ key: `total:${c.id}`, kind: 'total', lease: '', title: `The lines do not add up to the check of ${sayDay(c.date)}`, why: `The lines and other amounts come to ${usd(added)}. The check is ${usd(c.total)}.`, note: 'First see whether a line was misread or left out.', lines: c.lines.map((l) => l.id), months: [], asks: [] })
  }
  const leases = [...new Set(all.map((l) => l.lease))]
  for (const lease of leases) {
    const mine = all.filter((l) => l.lease === lease)
    const bad = mine.filter((l) => l.sums.price === false || l.sums.share === false || l.sums.net === false)
    if (bad.length) out.push({ key: `sums:${lease}`, kind: 'sums', lease, title: `A sum does not work out on ${named(lease)}`, why: bad.slice(0, 3).map((l) => `${say(l.month)}, ${productName(l.product)}: ${l.sums.price === false ? 'volume times price is not the value printed' : l.sums.share === false ? 'the value times your decimal is not your share' : 'your share less taxes and deductions is not the net'}.`).join(' '), note: 'First see whether a number was misread.', lines: bad.map((l) => l.id), months: bad.map((l) => l.month), asks: [] })
    // K.S.A. 55-1620 lists what each payment must show.
    const lacks = [['volume', 'the volume sold'], ['price', 'the price'], ['decimal', 'your decimal interest'], ['ownerGross', 'your share before deductions'], ['ownerNet', 'your share after deductions']] as const
    const gone = lacks.filter(([k]) => mine.some((l) => l[k] === null))
    if (gone.length) { const ls = mine.filter((l) => gone.some(([k]) => l[k] === null)); out.push({ key: `missing:${lease}`, kind: 'missing-item', lease, title: `The statement for ${named(lease)} leaves something out`, why: `Not found: ${list(gone.map(([, t]) => t))}.`, note: 'K.S.A. 55-1620 lists what must come with each payment on a Kansas lease. First see whether it was missed when the page was read.', lines: ls.map((l) => l.id), months: ls.map((l) => l.month), asks: [] }) }

    for (const product of new Set(mine.map((l) => l.product))) {
      const ls = mine.filter((l) => l.product === product), regular = ls.filter((l) => (l.volume ?? 0) >= 0 && (l.ownerNet ?? 0) >= 0)
      // By month sold, not by check: a late payment for an older month must not read as if it came after a newer one. One month paid twice stays in the order paid.
      const byMonth = [...regular].sort((a, b) => a.month.localeCompare(b.month)), order = (a: Paid, b: Paid) => a.checkDate.localeCompare(b.checkDate) || a.month.localeCompare(b.month)
      for (let i = 1; i < byMonth.length; i++) {
        const a = byMonth[i - 1]!, b = byMonth[i]!
        if (a.decimal !== null && b.decimal !== null && Math.abs(a.decimal - b.decimal) > 5e-7) out.push({ key: `decimal:${b.id}`, kind: 'decimal', lease, title: `Your share of ${named(lease)} changed`, why: `It was ${a.decimal} for ${say(a.month)} and ${b.decimal} for ${say(b.month)}.`, note: 'A share can change after a sale, an inheritance, a new unit or a title correction. The payer can say which.', lines: [a.id, b.id], months: [b.month], asks: ['identity'] })
      }
      // A new charge is one that no earlier statement has. Inside one day the months sold decide.
      const known = new Set<string>(), fresh = new Set<string>()
      regular.toSorted(order).forEach((l, i, paid) => {
        const now = l.charges.filter((c) => c.kind === 'deduction' && c.amount > 0), novel = now.filter((c) => !known.has(c.code || 'Deduction'))
        if (i > 0 && novel.length) { fresh.add(l.id); const name = list(novel.map((c) => c.code ? c.code.toLowerCase() : 'a deduction')); out.push({ key: `new:${l.id}`, kind: 'new-deduction', lease, title: `A new charge on ${named(lease)}: ${name}`, why: `${usd(cents(novel.reduce((t, c) => t + c.amount, 0)))} came out of your share for ${say(l.month)}. It is not on the earlier statements you added.`, note: 'Whether a charge is allowed depends on the words of your lease.', lines: [l.id, paid[i - 1]!.id], months: [l.month], asks: ['deductions'] }) }
        now.forEach((c) => known.add(c.code || 'Deduction'))
      })
      // A larger part taken out, against up to six lines of earlier months. A jump is asked about once, in the month it came.
      const jumped = new Set<string>()
      for (const l of byMonth) {
        const past = byMonth.filter((p) => p.month < l.month).slice(-6), prev = past.at(-1)
        if (!prev || fresh.has(l.id) || jumped.has(l.month)) continue
        const sums = past.filter((p) => p.ownerGross), rate = sums.reduce((t, p) => t + ded(p), 0) / sums.reduce((t, p) => t + p.ownerGross!, 0)
        const is = l.ownerGross ? ded(l) / l.ownerGross : 0, justBefore = prev.ownerGross ? ded(prev) / prev.ownerGross : 0
        if (sums.length && Number.isFinite(rate) && rate > 0 && is - justBefore > 0.05 && is - rate > 0.05 && ded(l) - rate * l.ownerGross! >= 1) { jumped.add(l.month); out.push({ key: `larger:${l.id}`, kind: 'larger-deduction', lease, title: `Deductions took a larger part of ${named(lease)}`, why: `They took ${Math.round(is * 100)}% of your share for ${say(l.month)}, or ${usd(ded(l))}. Before that they took about ${Math.round(rate * 100)}%.`, note: 'Some charges are fixed amounts, so they take a larger part when prices are low.', lines: [l.id, ...sums.map((p) => p.id)], months: [l.month], asks: ['deductions'] }) }
      }
      // Late: 60 days after the end of the month of sale (K.S.A. 55-1614), 120 for a new well.
      const paidOnce = new Set<string>(), late: Paid[] = []
      for (const l of ls) { if (!paidOnce.has(l.month) && (l.volume ?? 0) > 0 && l.checkDate > addDays(lastDay(l.month), 60)) late.push(l); paidOnce.add(l.month) }
      if (late.length) { const w = late.reduce((a, b) => (daysFrom(lastDay(a.month), a.checkDate) >= daysFrom(lastDay(b.month), b.checkDate) ? a : b)); out.push({ key: `late:${lease}:${product}`, kind: 'late', lease, title: `${named(lease)} was paid later than 60 days`, why: `Sales of ${say(w.month)} were paid on ${sayDay(w.checkDate)}, ${daysFrom(lastDay(w.month), w.checkDate)} days after the month ended.${late.length > 1 ? ` ${late.length} months were paid this late.` : ''}`, note: 'Kansas law sets interest on late payments from 60 days after the month of sale, or 120 days for the first sales of a new well. Payers may hold small amounts until they add up, and may wait when title is in doubt.', lines: late.map((l) => l.id), months: late.map((l) => l.month), asks: [] }) }
      const fixes = ls.filter((l) => (l.volume ?? 0) < 0 || (l.ownerNet ?? 0) < 0)
      if (fixes.length) out.push({ key: `fix:${lease}:${product}:${fixes.at(-1)!.id}`, kind: 'correction', lease, title: `The payer took back an earlier payment on ${named(lease)}`, why: `${usd(cents(fixes.reduce((t, l) => t + (l.ownerNet ?? 0), 0)))} for ${spanText(fixes.map((l) => l.month))}.`, note: 'A payer often takes back a month and pays it again with new figures. Look for both lines.', lines: fixes.map((l) => l.id), months: fixes.map((l) => l.month), asks: ['deductions'] })
    }

    const figures = state.get(lease)
    if (figures) for (const product of ['oil', 'gas'] as const) {
      const rows = compare(mine, figures).filter((r) => r.product === product), shared = rows.filter((r) => r.paid !== null && r.state !== null)
      const add = (rs: typeof rows, k: 'paid' | 'state') => rs.reduce((t, r) => t + r[k]!, 0), apart = (rs: typeof rows) => (add(rs, 'state') > 0 ? Math.abs(add(rs, 'paid') - add(rs, 'state')) / add(rs, 'state') : 0)
      // A gap that began lately is hidden by the good months before it, so the last six are tried too.
      const both = shared.length > 6 && apart(shared) <= 0.1 ? shared.slice(-6) : shared, p = add(both, 'paid'), s = add(both, 'state')
      // Oil waits in tanks, so one or two months say little.
      if (both.length >= (product === 'oil' ? 3 : 1) && s > 0 && Math.abs(p - s) / s > 0.1) out.push({ key: `state:${lease}:${product}`, kind: 'state-volume', lease, title: `${named(lease)}: the state has ${p < s ? 'more' : 'less'} ${product} than you were paid on`, why: `Over ${both.length < shared.length ? 'the last ' : ''}${both.length} month${both.length === 1 ? '' : 's'} you were paid on ${count(p)} ${unit(product)}. The state has ${count(s)}. That is ${Math.round((Math.abs(p - s) / s) * 100)}% ${p < s ? 'less' : 'more'}.`, note: product === 'gas' ? 'Sales and production can differ. Gas may be used on the lease or lost, and may be measured at another place. More than one company may buy from the lease.' : 'Sales and production can differ. Oil can wait in tanks for weeks, and more than one company may buy from the lease.', lines: both.flatMap((r) => r.lines), months: both.map((r) => r.month), asks: ['state-volumes', 'identity', 'split-stream'] })
      const unpaid = rows.filter((r) => r.paid === null && (r.state ?? 0) > 0)
      if (unpaid.length) out.push({ key: `gap:${lease}:${product}`, kind: 'missing-month', lease, title: `No ${product} payment found for ${unpaid.length === 1 ? say(unpaid[0]!.month) : `${unpaid.length} months`} on ${named(lease)}`, why: `The state has production for ${list(unpaid.slice(0, 4).map((r) => `${say(r.month)} (${count(r.state!)} ${unit(product)})`))}${unpaid.length > 4 ? ' and more' : ''}, and you were paid for months before and after.`, note: 'You may be missing a statement, or the oil may have been sold in a later month.', lines: [], months: unpaid.map((r) => r.month), asks: ['state-volumes', 'identity'] })
    }
  }
  // The same product in the same month at very different prices.
  const priced = all.filter((l) => l.price && l.volume && l.volume > 0 && (l.product === 'oil' || l.product === 'gas'))
  const worst = new Map<string, { low: Paid; high: Paid }>()
  for (const low of priced) for (const high of priced) if (low.lease !== high.lease && low.month === high.month && low.product === high.product && low.price! < high.price! * 0.85) { const k = `${low.lease}:${low.product}`, had = worst.get(k); if (!had || high.price! / low.price! > had.high.price! / had.low.price!) worst.set(k, { low, high }) }
  for (const [k, { low, high }] of worst) out.push({ key: `price:${k}`, kind: 'price-gap', lease: low.lease, title: `${named(low.lease)} got a lower ${low.product} price than ${named(high.lease)}`, why: `For ${say(low.month)} it was $${low.price} against $${high.price}.`, note: 'Quality, heat content, distance and the sales contract all change the price. Some payers take charges out before they print the price.', lines: [low.id, high.id], months: [low.month], asks: ['deductions', 'affiliates'] })
  const order: Kind[] = ['total', 'sums', 'missing-item', 'decimal', 'state-volume', 'missing-month', 'new-deduction', 'larger-deduction', 'price-gap', 'correction', 'late']
  return out.map((q) => ({ ...q, months: [...new Set(q.months)].sort(), lines: [...new Set(q.lines)] })).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.lease.localeCompare(b.lease) || (b.months.at(-1) ?? '').localeCompare(a.months.at(-1) ?? ''))

}
/** The law lets an owner ask about the 12 months before the request. */
export const askable = (month: string, today: string) => month >= addMonths(today.slice(0, 7), -12) && month <= today.slice(0, 7)
