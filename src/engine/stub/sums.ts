import type { SaleLine, Sums } from './types.ts'

const places = (n: number) => { const s = String(n); return s.includes('e-') ? 8 : (s.split('.')[1]?.length ?? 0) }
const half = (n: number, least: number) => 0.5 * 10 ** -Math.max(least, places(n))
type Figures = Pick<SaleLine, 'volume' | 'price' | 'gross' | 'decimal' | 'ownerGross' | 'ownerNet' | 'charges'>

/** Try the three sums on a line again after a person has changed it. null means a number is missing. */
export function trySums(l: Figures): Sums {
  const { volume: v, price: p, gross: g, decimal: d, ownerGross: o, ownerNet: n } = l
  const worked = v !== null && p !== null ? v * p : null
  const slack = v !== null && p !== null ? Math.abs(v) * half(p, 2) + Math.abs(p) * half(v, 2) + 0.011 : 0
  // Some statements print no whole value, only the owner's share. Then volume, price and decimal are tried together.
  const price = worked === null ? null : g !== null ? Math.abs(worked - g) <= slack : d !== null && o !== null ? Math.abs(worked * d - o) <= slack * Math.abs(d) + Math.abs(worked) * half(d, 6) + 0.011 : null
  const share = g !== null && d !== null && o !== null ? Math.abs(g * d - o) <= Math.abs(g) * half(d, 6) + 0.011 : price !== null && g === null ? price : null
  const out = l.charges.reduce((t, c) => t + c.amount, 0)
  const net = o !== null && n !== null ? Math.abs(o - out - n) <= 0.0051 + 0.005 * (l.charges.length + 1) : null
  return { price, share, net }
}
