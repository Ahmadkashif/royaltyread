import type { Charge, SaleLine, Sums } from './types.ts'
import type { Num } from './tokens.ts'

/**
 * Work out what each printed number is by trying the sums every statement must obey:
 *   volume x price = value      value x decimal = your share      your share - taxes - deductions = net
 * Column headings only break ties. This is why a layout nobody has seen before can still be read.
 */

/** What a column heading says about the numbers under it. */
export type Hint = { role?: Role; owner?: boolean; label?: { kind: Charge['kind']; code: string } }
export type Role = 'volume' | 'price' | 'value' | 'decimal' | 'tax' | 'deduct' | 'net' | 'heat' | 'charge'
export type Hinted = Num & { hint: Hint; label?: { kind: Charge['kind']; code: string } }

export type Solved = Pick<SaleLine, 'volume' | 'price' | 'gross' | 'decimal' | 'ownerGross' | 'charges' | 'ownerNet' | 'sums'> & { score: number }

const half = (n: { places: number }) => 0.5 * 10 ** -n.places
const cents = (x: number) => Math.round(x * 100) / 100
const same = (a: number, b: number, t: number) => Math.abs(a - b) <= t + 1e-9

/** How far volume x price may sit from the printed value because of rounding. */
export const priceSlack = (v: Num, p: Num) => Math.abs(v.value) * half(p) + Math.abs(p.value) * half(v) + 0.006
const shareSlack = (g: Num, d: Num) => Math.abs(g.value) * half(d) + 0.0051 + Math.abs(d.value) * half(g)

const fits = (n: Hinted, role: Role, owner?: boolean) => {
  if (!n.hint.role) return 0
  const same = n.hint.role === role || (role === 'value' && n.hint.role === 'net' && n.hint.owner === undefined)
  if (role === 'net' && n.hint.role === 'value') return -0.3
  if (!same) return n.hint.role === 'charge' && (role === 'tax' || role === 'deduct') ? 0.6 : -1.1
  return owner !== undefined && n.hint.owner !== undefined && n.hint.owner !== owner ? -0.5 : 1.2
}

export function solve(all: Hinted[]): Solved | null {
  const nums = all.slice(0, 48)
  const decimals = nums.filter((n) => n.value > 0 && n.value <= 1 && (n.places >= 6 || n.hint.role === 'decimal' || (n.places === 5 && fits(n, 'decimal') > -1)))
  const money = nums.filter((n) => n.places === 2 || n.value === 0 || (n.places < 2 && fits(n, 'value') > 0))
  type Part = { v?: Hinted; p?: Hinted; g?: Hinted; d?: Hinted; og?: Hinted; score: number; price: boolean | null; share: boolean | null }
  const parts: Part[] = []

  // Volume x price = value, for the whole well or for your share.
  const triples: { v: Hinted; p: Hinted; g: Hinted; score: number }[] = []
  for (const g of money) if (g.value !== 0) for (const v of nums) {
    if (v === g || v.value === 0 || v.places > 4 || fits(v, 'volume') < -1) continue
    for (const p of nums) {
      if (p === v || p === g || p.value === 0 || p.places < 1 || p.places > 7 || Math.abs(p.value) > 400) continue
      const slack = priceSlack(v, p)
      if (Math.sign(v.value * p.value) !== Math.sign(g.value) || !same(v.value * p.value, g.value, slack)) continue
      const loose = slack / Math.abs(g.value)
      if (loose > 0.08) continue
      if (Math.abs(v.value) === 1 || Math.abs(p.value) === 1) continue
      triples.push({ v, p, g, score: 3 - Math.min(1.5, loose * 40) + fits(v, 'volume') + fits(p, 'price') + fits(g, 'value') + (v.word.x0 < g.word.x0 || v.row < g.row ? 0.2 : 0) + (p.places > 2 ? 0.2 : 0) })
    }
  }
  // Value x decimal = your share.
  const pairs: { g: Hinted; d: Hinted; og: Hinted; score: number }[] = []
  for (const d of decimals) for (const g of money) for (const og of money) {
    if (g === og || g === d || og === d || g.value === 0 || Math.abs(og.value) > Math.abs(g.value) + 0.005 || Math.sign(og.value || g.value) !== Math.sign(g.value)) continue
    if (!same(g.value * d.value, og.value, shareSlack(g, d))) continue
    const exact = Math.min(1, Math.abs(og.value) / 0.5)
    pairs.push({ g, d, og, score: 3 * exact + fits(d, 'decimal') + fits(g, 'value', false) + fits(og, 'value', true) })
  }
  for (const s of pairs) {
    const t = triples.filter((t) => t.g === s.g && t.v !== s.d && t.p !== s.d && t.v !== s.og && t.p !== s.og).sort((a, b) => b.score - a.score).slice(0, 3)
    for (const x of t) parts.push({ ...x, ...s, score: x.score + s.score, price: true, share: true })
    if (!t.length) parts.push({ ...s, score: s.score, price: null, share: true })
  }
  // Statements that print the well's volume but only your share of the money: volume x price x decimal = your share.
  for (const d of decimals) for (const og of money) if (og.value !== 0) for (const v of nums) for (const p of nums) {
    if (new Set([d, og, v, p]).size < 4 || v.value === 0 || p.value === 0 || p.places < 1 || p.places > 7 || v.places > 4 || Math.abs(p.value) > 400) continue
    if (fits(v, 'volume') < 0 || fits(p, 'price') < 0) continue
    const want = v.value * p.value * d.value, slack = priceSlack(v, p) * d.value + Math.abs(v.value * p.value) * half(d) + 0.0051
    if (same(want, og.value, slack) && slack / Math.abs(og.value) < 0.08) parts.push({ v, p, d, og, score: 4 + fits(v, 'volume') + fits(p, 'price') + fits(og, 'value', true) + fits(d, 'decimal') - Math.min(1.5, (slack / Math.abs(og.value)) * 40), price: true, share: true })
  }
  for (const t of triples) {
    // Your volume x price = your share, with no whole-well value printed.
    parts.push({ v: t.v, p: t.p, og: t.g, d: decimals[0], score: t.score + fits(t.g, 'value', true) - 0.6, price: true, share: null })
  }
  // Nothing added up. Fall back on the headings, and say the sums were not found.
  const pick = (role: Role, owner?: boolean) => nums.filter((n) => fits(n, role, owner) > 0).sort((a, b) => fits(b, role, owner) - fits(a, role, owner))[0]
  const named: Part = { v: pick('volume'), p: pick('price'), g: pick('value', false), d: pick('decimal') ?? decimals[0], og: pick('value', true), score: 0, price: null, share: null }
  if (named.g === named.og) named.g = undefined
  parts.push(named)

  let best: Solved | null = null
  for (const part of parts.sort((a, b) => b.score - a.score).slice(0, 16)) {
    const used = new Set([part.v, part.p, part.g, part.d, part.og])
    const end = finish(nums, used as Set<Hinted>, part.og, part.d)
    const seen = new Set([...used, ...end.used])
    const left = nums.filter((n) => !seen.has(n) && n.value !== 0 && !explained(n, part.d, seen as Set<Hinted>, nums)).length
    const score = part.score + end.score - 0.12 * left
    if (best && best.score >= score) continue
    const sums: Sums = {
      price: part.price ?? test(part.v, part.p, part.g ?? part.og, priceSlack),
      share: part.share ?? (part.g && part.d && part.og ? same(part.g.value * part.d.value, part.og.value, shareSlack(part.g, part.d)) : null),
      net: end.net,
    }
    best = { volume: part.v?.value ?? null, price: part.p?.value ?? null, gross: part.g?.value ?? null, decimal: part.d?.value ?? null, ownerGross: part.og?.value ?? null, charges: end.charges, ownerNet: end.on?.value ?? null, sums, score }
  }
  return best
}

function test(v: Num | undefined, p: Num | undefined, g: Num | undefined, slack: (v: Num, p: Num) => number) {
  return v && p && g ? same(v.value * p.value, g.value, slack(v, p)) : null
}

/** A number that is another number times the decimal is only the well's side of something already read. */
function explained(n: Hinted, d: Hinted | undefined, seen: Set<Hinted>, nums: Hinted[]) {
  if (n.hint.role === 'heat') return true
  if (!d) return false
  return nums.some((m) => m !== n && (same(n.value * d.value, m.value, Math.abs(n.value) * half(d) + half(m)) && (seen.has(m) || m.value !== 0) || same(m.value * d.value, n.value, Math.abs(m.value) * half(d) + half(n))))
}

/** Find the taxes and deductions that lead from your share down to your net. */
function finish(nums: Hinted[], used: Set<Hinted>, og: Hinted | undefined, d: Hinted | undefined) {
  type End = { on?: Hinted; charges: Charge[]; used: Hinted[]; net: boolean | null; score: number }
  let best: End = { charges: [], used: [], net: null, score: 0 }
  if (!og) return best
  const free = nums.filter((n) => !used.has(n) && n.value !== 0 && (n.places === 2 || n.places === 0 && n.hint.role) && n.hint.role !== 'heat' && n.hint.role !== 'decimal' && Math.abs(n.value) <= Math.abs(og.value) * 1.6 + 0.01)
  // The well's side of a charge is not yours. Drop it when your side is printed too.
  const mine = free.filter((n) => !(d && n.hint.owner !== true && free.some((m) => m !== n && m.value !== 0 && Math.abs(n.value) > 0.5 && same(Math.abs(n.value) * d.value, Math.abs(m.value), Math.abs(n.value) * half(d) + 0.0051))))
  const nets = [...free.filter((n) => fits(n, 'net', true) > -1), ...nums.filter((n) => !used.has(n) && n.value === 0 && n.hint.role === 'net')]
  const charge = (n: Hinted): Charge => ({ kind: n.label?.kind ?? (n.hint.role === 'tax' ? 'tax' : 'deduction'), code: n.label?.code ?? '', amount: 0 })
  const cost = (n: Hinted) => (n.label ? 0.7 : 0) + Math.max(fits(n, 'tax', true), fits(n, 'deduct', true), n.hint.role === 'charge' ? 0.6 : -2)
  for (const on of nets) {
    const gap = cents(og.value - on.value)
    const last = (on.word.x0 > og.word.x0 || on.row > og.row ? 0.4 : -0.6) + fits(on, 'net', true) - (mine.includes(on) || nums.indexOf(on) < 0 ? 0 : 0.8)
    if (Math.abs(gap) < 0.005) { const s = 1.6 + last; if (s > best.score) best = { on, charges: [], used: [on], net: true, score: s }; continue }
    const pool = mine.filter((n) => n !== on && n !== og && cost(n) > -1.2).sort((a, b) => cost(b) - cost(a)).slice(0, 11)
    for (let mask = 1; mask < 1 << pool.length; mask++) {
      let size = 0, sum = 0, s = 0
      for (let i = 0; i < pool.length; i++) if (mask & (1 << i)) { size++; sum += Math.abs(pool[i]!.value); s += Math.min(1.2, cost(pool[i]!)) }
      if (size > 7) continue
      // Charges are printed as 5.00, -5.00 or 5.00- on different statements, but all the same way within one line.
      const reverse = Math.sign(gap)
      const ok = Math.abs(sum - Math.abs(gap)) < 0.005 + 0.0101 * Math.min(size, 2)
      const signed = pool.reduce((t, n, i) => t + (mask & (1 << i) ? n.value : 0), 0)
      const mixed = !ok && (Math.abs(signed - gap) < 0.0151 || Math.abs(signed + gap) < 0.0151)
      if (!ok && !mixed) continue
      const exact = Math.abs((ok ? sum : Math.abs(signed)) - Math.abs(gap)) < 0.005 ? 0.4 : 0
      // With no headings to go by, the net is printed after what was taken out to reach it.
      const after = pool.every((n, i) => !(mask & (1 << i)) || !!n.label || on.row > n.row || (on.row === n.row && on.word.x0 > n.word.x0)) ? 0.3 : -0.3
      const score = 2.6 + after + last + exact + s / size * 1.2 + 0.1 * size
      if (score <= best.score) continue
      const picked = pool.filter((_, i) => mask & (1 << i))
      const flip = Math.abs(signed - gap) < 0.0151 ? 1 : -1
      best = { on, used: [on, ...picked], net: true, score, charges: picked.map((n) => ({ ...charge(n), amount: cents(ok ? reverse * Math.abs(n.value) : flip * n.value) })) }
    }
  }
  if (best.net) return best
  const on = nets.filter((n) => fits(n, 'net', true) > 0).at(-1)
  const picked = mine.filter((n) => n !== on && cost(n) > 0)
  if (!on && !picked.length) return best
  return { on, used: [...(on ? [on] : []), ...picked], net: on ? false : null, score: 0.5, charges: picked.map((n) => ({ ...charge(n), amount: cents(Math.sign(og.value) * Math.abs(n.value)) })) } satisfies End
}
