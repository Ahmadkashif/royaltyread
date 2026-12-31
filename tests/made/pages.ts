// Made-up statements with known truth. No real owner, payer or lease is copied. Volumes and prices are drawn at random.
import { PDFDocument, StandardFonts, type PDFFont, type PDFPage } from 'pdf-lib'

export type TLine = { property: string; month: string; product: string; volume: number; price: number; gross: number; decimal: number; ownerGross: number; charges: { kind: 'tax' | 'deduction'; code: string; amount: number }[]; ownerNet: number }
export type Truth = { layout: string; checkTotal: number; lines: TLine[] }
export const rng = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const cents = (x: number) => Math.round(x * 100) / 100
const LAST = 'ALBRIGHT,BECKER,CARLSON,DREILING,ENGEL,FRIESEN,GOERING,HOFFMAN,ISAACS,JANTZ,KOEHN,LEIKER,MAIER,NUSS,OCHS,PFEIFER,QUINT,RUDER,SCHMIDT,TOEWS,UNRUH,VOTH,WASINGER,YODER,ZIMMER'.split(',')
const COUNTY = 'ELLIS,BARTON,RUSSELL,STAFFORD,BARBER,HASKELL,FINNEY,GRANT,STEVENS,SEWARD,NESS,GRAHAM,ROOKS,TREGO,MEADE'.split(',')
export function truth(r: () => number, layout: string): Truth & { props: { name: string; no: string; county: string }[] } {
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]!
  const props = Array.from({ length: 1 + Math.floor(r() * 3) }, () => ({ name: `${pick(LAST)} ${pick(['A', 'B', 'UNIT', '1-' + (1 + Math.floor(r() * 36)), '#' + (1 + Math.floor(r() * 4)), 'TRUST 2-14', ''])}`.trim(), no: String(100000 + Math.floor(r() * 800000)), county: pick(COUNTY) })).filter((p, i, a) => a.findIndex((q) => q.name === p.name) === i)
  const lines: TLine[] = []
  const M = 1 + Math.floor(r() * 12)
  for (const p of props) {
    const gas = r() < 0.5, decimal = Number((r() < 0.5 ? 0.125 / (1 + Math.floor(r() * 24)) : 0.001 + r() * 0.12).toFixed(pick([6, 8, 8]))), both = r() < 0.25
    for (const product of both ? ['oil', 'gas'] : [gas ? 'gas' : 'oil']) for (let k = 0; k < (r() < 0.3 ? 2 : 1); k++) {
      const m = ((M - 1 - k + 12) % 12) + 1, month = `${M - 1 - k < 0 ? 2025 : 2026}-${String(m).padStart(2, '0')}`
      const rev = r() < 0.05 ? -1 : 1
      const volume = rev * (product === 'oil' ? cents(20 + r() * 900) : Math.round(80 + r() * 9000))
      const price = Number((product === 'oil' ? 55 + r() * 40 : 1.4 + r() * 4).toFixed(pick([2, 4, 4])))
      // The payer works with more digits than it prints.
      const gross = cents(volume * (price + (r() - 0.5) * (Number.isInteger(price * 100) ? 0.0098 : 0.000098))), ownerGross = cents(gross * decimal)
      const charges: TLine['charges'] = []
      if (r() < 0.8) charges.push({ kind: 'tax', code: 'SEV', amount: cents(ownerGross * 0.0433) })
      if (r() < 0.5) charges.push({ kind: 'tax', code: 'CONS', amount: cents(ownerGross * 0.004) })
      if (product === 'gas') { if (r() < 0.7) charges.push({ kind: 'deduction', code: 'GATH', amount: cents(ownerGross * (0.05 + r() * 0.2)) }); if (r() < 0.4) charges.push({ kind: 'deduction', code: 'COMP', amount: cents(ownerGross * (0.02 + r() * 0.08)) }); if (r() < 0.2) charges.push({ kind: 'deduction', code: 'MKTG', amount: cents(ownerGross * 0.03) }) }
      else if (r() < 0.25) charges.push({ kind: 'deduction', code: 'TRAN', amount: cents(ownerGross * (0.01 + r() * 0.04)) })
      const c = charges.filter((x) => x.amount !== 0)
      lines.push({ property: p.name, month, product, volume, price, gross, decimal, ownerGross, charges: c, ownerNet: cents(ownerGross - c.reduce((t, x) => t + x.amount, 0)) })
    }
  }
  return { layout, checkTotal: cents(lines.reduce((t, l) => t + l.ownerNet, 0)), lines, props }
}

type Ctx = { page: PDFPage; f: PDFFont; b: PDFFont; size: number; r: () => number }
const put = (c: Ctx, s: string, x: number, y: number, right = false, bold = false) => { const f = bold ? c.b : c.f; c.page.drawText(s, { x: right ? x - f.widthOfTextAtSize(s, c.size) : x, y, size: c.size, font: f }) }
const comma = (n: number, d = 2) => { const [a, b] = Math.abs(n).toFixed(d).split('.'); return (a!.replace(/\B(?=(\d{3})+$)/g, ',') + (b ? '.' + b : '')) }
type Neg = 'lead' | 'trail' | 'paren'
const money = (n: number, neg: Neg = 'lead', d = 2) => (n < 0 ? (neg === 'lead' ? '-' + comma(n, d) : neg === 'trail' ? comma(n, d) + '-' : `(${comma(n, d)})`) : comma(n, d))
const MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
const date = (m: string, k: number) => { const [y, mm] = m.split('-') as [string, string]; return [`${mm}/${y.slice(2)}`, `${mm}/${y}`, `${MON[+mm - 1]} ${y}`, `${MON[+mm - 1]}-${y.slice(2)}`, `${+mm}/1/${y}`, `${y}-${mm}`][k % 6]! }
const sum = (l: TLine, kind: string) => cents(l.charges.filter((c) => c.kind === kind).reduce((t, c) => t + c.amount, 0))
const dp = (n: number) => String(n).split('.')[1]?.length ?? 0
const price = (n: number) => comma(n, dp(n) > 2 ? 4 : 2)
const WORDS: Record<string, string> = { SEV: 'SEVERANCE TAX', CONS: 'CONSERVATION FEE', GATH: 'GATHERING', COMP: 'COMPRESSION', MKTG: 'MARKETING', TRAN: 'TRANSPORTATION' }

function top(c: Ctx, t: Truth, k: number) {
  put(c, ['PRAIRIE BEND OPERATING LLC', 'Example Crude Purchasing Company', 'SALT FORK ENERGY, INC.', 'Two Rivers Gas Partners LP'][k % 4]!, 40, 750, false, true)
  put(c, ['Check Number: 0048213', 'CHECK NO. 771204', 'Payment #: 55120', 'Check # 90021'][k % 4]!, 400, 750)
  put(c, ['Check Date: 12/24/2026', 'DATE 11/25/2026', 'Payment Date: Dec 24, 2026', 'Check Date 2026-12-24'][k % 4]!, 400, 738)
  put(c, ['Owner Number: 1200458', 'OWNER NO. 88123', 'Owner #: 4471902', 'Owner No 300412'][k % 4]!, 40, 738)
  put(c, 'J. SAMPLE OWNER', 40, 720); put(c, '100 EXAMPLE ST', 40, 709); put(c, 'HAYS KS 67601', 40, 698)
}
type Col = { h: string[]; x: number; right?: boolean; v: (l: TLine, p: { name: string; no: string; county: string }) => string }
function table(c: Ctx, t: ReturnType<typeof truth>, cols: Col[], y: number, o: { group: boolean; step: number; prop?: (p: { name: string; no: string; county: string }) => string; after?: (l: TLine, y: number) => number; each?: (p: string, y: number) => number }) {
  const deep = Math.max(...cols.map((k) => k.h.length))
  for (const k of cols) k.h.forEach((h, i) => put(c, h, k.x, y - (i + deep - k.h.length) * o.step, k.right, true))
  y -= deep * o.step + 4
  let last = ''
  for (const l of t.lines) {
    const p = t.props.find((p) => p.name === l.property)!
    if (o.group && last !== l.property) { if (last && o.each) y = o.each(last, y); y -= 3; put(c, o.prop!(p), 40, y); y -= o.step; last = l.property }
    for (const k of cols) { const s = k.v(l, p); if (s) put(c, s, k.x, y, k.right) }
    y -= o.step
    if (o.after) y = o.after(l, y)
  }
  if (last && o.each) y = o.each(last, y)
  return y - 6
}
const charge = (l: TLine, k: string, i: number) => l.charges.filter((c) => c.kind === k)[i]

export const LAYOUTS: Record<string, (c: Ctx, t: ReturnType<typeof truth>, k: number, neg: Neg) => void> = {
  // --- used while building ---
  wide(c, t, k, neg) { // everything on one row under a property heading
    const y = table(c, t, [
      { h: ['Sale', 'Date'], x: 40, v: (l) => date(l.month, k) }, { h: ['Prod'], x: 92, v: (l) => (l.product === 'oil' ? 'OIL' : 'GAS') },
      { h: ['Volume'], x: 160, right: true, v: (l) => money(l.volume, neg) }, { h: ['Price'], x: 200, right: true, v: (l) => price(l.price) },
      { h: ['Gross', 'Value'], x: 262, right: true, v: (l) => money(l.gross, neg) }, { h: ['Owner', 'Decimal'], x: 318, right: true, v: (l) => l.decimal.toFixed(8) },
      { h: ['Owner', 'Gross'], x: 372, right: true, v: (l) => money(l.ownerGross, neg) }, { h: ['Owner', 'Taxes'], x: 424, right: true, v: (l) => money(sum(l, 'tax'), neg) },
      { h: ['Owner', 'Deducts'], x: 480, right: true, v: (l) => money(sum(l, 'deduction'), neg) }, { h: ['Owner', 'Net'], x: 540, right: true, v: (l) => money(l.ownerNet, neg) },
    ], 670, { group: true, step: 12, prop: (p) => `Property: ${p.no}  ${p.name}   County: ${p.county}, KS` })
    put(c, 'Check Total', 400, y, false, true); put(c, money(t.checkTotal, neg), 540, y, true)
  },
  codes(c, t, k, neg) { // taxes and deductions one per row, each with a code
    const y = table(c, t, [
      { h: ['DATE'], x: 40, v: (l) => date(l.month, k + 1) }, { h: ['PR'], x: 90, v: (l) => (l.product === 'oil' ? 'O' : 'G') }, { h: ['INT'], x: 108, v: () => 'RI' },
      { h: ['QUANTITY'], x: 180, right: true, v: (l) => money(l.volume, neg) }, { h: ['PRICE'], x: 225, right: true, v: (l) => price(l.price) },
      { h: ['GROSS VALUE'], x: 300, right: true, v: (l) => money(l.gross, neg) }, { h: ['NRI'], x: 360, right: true, v: (l) => l.decimal.toFixed(8) },
      { h: ['YOUR SHARE'], x: 425, right: true, v: (l) => money(l.ownerGross, neg) }, { h: ['CD'], x: 440, v: (l) => l.charges[0]?.code.slice(0, 4) ?? '' },
      { h: ['DEDUCT/TAX'], x: 505, right: true, v: (l) => (l.charges[0] ? money(l.charges[0].amount, neg) : '') }, { h: ['NET'], x: 565, right: true, v: (l) => money(l.ownerNet, neg) },
    ], 670, { group: true, step: 11, prop: (p) => `${p.no} ${p.name}          ${p.county}, KS`, after: (l, y) => { for (const x of l.charges.slice(1)) { put(c, x.code, 440, y); put(c, money(x.amount, neg), 505, y, true); y -= 11 } return y } })
    put(c, 'CHECK AMOUNT', 420, y); put(c, '$' + money(t.checkTotal, neg), 565, y, true)
  },
  flat(c, t, k, neg) { // the property is a column
    const y = table(c, t, [
      { h: ['Property Name'], x: 30, v: (_, p) => p.name }, { h: ['Prod Date'], x: 130, v: (l) => date(l.month, k + 2) }, { h: ['Product'], x: 185, v: (l) => (l.product === 'oil' ? 'Oil' : 'Gas') },
      { h: ['Owner', 'Interest'], x: 270, right: true, v: (l) => l.decimal.toFixed(8) }, { h: ['Gross', 'Volume'], x: 325, right: true, v: (l) => money(l.volume, neg) }, { h: ['Unit', 'Price'], x: 365, right: true, v: (l) => price(l.price) },
      { h: ['Total', 'Value'], x: 425, right: true, v: (l) => money(l.gross, neg) }, { h: ['Owner', 'Value'], x: 475, right: true, v: (l) => money(l.ownerGross, neg) },
      { h: ['Tax'], x: 515, right: true, v: (l) => money(sum(l, 'tax'), neg) }, { h: ['Deduct'], x: 555, right: true, v: (l) => money(sum(l, 'deduction'), neg) }, { h: ['Net', 'Amount'], x: 598, right: true, v: (l) => money(l.ownerNet, neg) },
    ], 670, { group: false, step: 13 })
    put(c, 'Net Amount Paid', 440, y); put(c, money(t.checkTotal, neg), 598, y, true)
  },
  pairs(c, t, k, neg) { // the well on the first row, the owner under it
    const both = (f: (l: TLine) => string, o: (l: TLine) => string) => [f, o]
    const y = table(c, t, [
      { h: ['Month', 'Type'], x: 40, v: (l) => date(l.month, k + 3) }, { h: ['Product'], x: 95, v: (l) => (l.product === 'oil' ? 'OIL' : 'GAS') },
      { h: ['Well Volume', 'Owner Volume'], x: 200, right: true, v: (l) => money(l.volume, neg) }, { h: ['Price', 'Decimal'], x: 265, right: true, v: (l) => price(l.price) },
      { h: ['Well Value', 'Owner Value'], x: 345, right: true, v: (l) => money(l.gross, neg) }, { h: ['Well Tax', 'Owner Tax'], x: 410, right: true, v: (l) => money(cents(sum(l, 'tax') / l.decimal), neg) },
      { h: ['Well Deduct', 'Owner Deduct'], x: 485, right: true, v: (l) => money(cents(sum(l, 'deduction') / l.decimal), neg) }, { h: ['Well Net', 'Owner Net'], x: 560, right: true, v: (l) => money(cents(l.ownerNet / l.decimal), neg) },
    ], 670, { group: true, step: 11, prop: (p) => `Lease ${p.no} ${p.name}  ${p.county} County, KS`, after: (l, y) => { put(c, 'RI', 40, y); put(c, money(cents(l.volume * l.decimal), neg), 200, y, true); put(c, l.decimal.toFixed(8), 265, y, true); put(c, money(l.ownerGross, neg), 345, y, true); put(c, money(sum(l, 'tax'), neg), 410, y, true); put(c, money(sum(l, 'deduction'), neg), 485, y, true); put(c, money(l.ownerNet, neg), 560, y, true); return y - 14 } })
    void both; put(c, 'Total This Check', 420, y); put(c, money(t.checkTotal, neg), 560, y, true)
  },
  // --- set aside: written before the first score and not looked at while fixing the reader ---
  story(c, t, k, neg) { // each charge written out on its own row with the well's and the owner's amount
    let y = 670
    put(c, 'SALES', 40, y, false, true); for (const [h, x] of [['UNITS', 200], ['UNIT PRICE', 260], ['100% VALUE', 340], ['DISB INT', 420], ['PAYEE AMOUNT', 520]] as const) put(c, h, x, y, true, true)
    y -= 16; let last = ''
    for (const l of t.lines) {
      const p = t.props.find((p) => p.name === l.property)!
      if (last !== l.property) { put(c, `WELL: ${p.name}   NO. ${p.no}   CNTY-${p.county}  ST-KS`, 40, y); y -= 13; last = l.property }
      put(c, `${date(l.month, k)}  ${l.product === 'oil' ? 'CRUDE' : 'GAS'}`, 50, y); put(c, money(l.volume, neg), 200, y, true); put(c, price(l.price), 260, y, true); put(c, money(l.gross, neg), 340, y, true); put(c, l.decimal.toFixed(8), 420, y, true); put(c, money(l.ownerGross, neg), 520, y, true); y -= 11
      for (const x of l.charges) { put(c, WORDS[x.code]!, 70, y); put(c, money(-cents(x.amount / l.decimal), 'trail'), 340, y, true); put(c, money(-x.amount, 'trail'), 520, y, true); y -= 11 }
      put(c, 'NET VALUE', 70, y); put(c, money(cents(l.ownerNet / l.decimal), neg), 340, y, true); put(c, money(l.ownerNet, neg), 520, y, true); y -= 16
    }
    put(c, 'TOTAL PAYMENT', 380, y); put(c, money(t.checkTotal, neg), 520, y, true)
  },
  small(c, t, k, neg) { // a small operator: only the owner's money, no whole-lease value, two code columns
    const y = table(c, t, [
      { h: ['Lease'], x: 36, v: (_, p) => p.name }, { h: ['Mo/Yr'], x: 140, v: (l) => date(l.month, k + 1) }, { h: ['O/G'], x: 192, v: (l) => (l.product === 'oil' ? 'O' : 'G') },
      { h: ['Bbls/Mcf'], x: 260, right: true, v: (l) => money(l.volume, neg) }, { h: ['$ per unit'], x: 315, right: true, v: (l) => price(l.price) }, { h: ['Your decimal'], x: 385, right: true, v: (l) => l.decimal.toFixed(6) === String(l.decimal) ? l.decimal.toFixed(6) : l.decimal.toFixed(8) },
      { h: ['Your gross'], x: 440, right: true, v: (l) => money(l.ownerGross, neg) }, { h: ['Taxes'], x: 485, right: true, v: (l) => money(sum(l, 'tax'), neg) }, { h: ['Other charges'], x: 545, right: true, v: (l) => (sum(l, 'deduction') ? money(sum(l, 'deduction'), neg) : '') }, { h: ['You receive'], x: 595, right: true, v: (l) => money(l.ownerNet, neg) },
    ], 670, { group: false, step: 14 })
    put(c, 'Amount of this check', 440, y); put(c, '$' + money(t.checkTotal, neg), 595, y, true)
  },
  split(c, t, k, neg) { // net before gross, heat factor, tax and deduction pairs side by side, totals after each property
    const y = table(c, t, [
      { h: ['PRODUCTION', 'PERIOD'], x: 40, v: (l) => date(l.month, k + 5) }, { h: ['', 'COMMODITY'], x: 105, v: (l) => (l.product === 'oil' ? 'OIL' : 'GAS') }, { h: ['', 'BTU'], x: 190, right: true, v: (l) => (l.product === 'gas' ? '1.0' + String(100 + Math.floor((l.volume * 7) % 899)) : '') },
      { h: ['NET REVENUE', 'INTEREST'], x: 250, right: true, v: (l) => l.decimal.toFixed(8) }, { h: ['PAYEE', 'NET'], x: 300, right: true, v: (l) => money(l.ownerNet, neg) }, { h: ['PAYEE', 'REVENUE'], x: 350, right: true, v: (l) => money(l.ownerGross, neg) },
      { h: ['SEV', 'TAX'], x: 392, right: true, v: (l) => (charge(l, 'tax', 0) ? money(-charge(l, 'tax', 0)!.amount, neg) : '') }, { h: ['OTHER', 'TAX'], x: 430, right: true, v: (l) => (charge(l, 'tax', 1) ? money(-charge(l, 'tax', 1)!.amount, neg) : '') },
      { h: ['POST PROD', 'CHARGES'], x: 480, right: true, v: (l) => (sum(l, 'deduction') ? money(-sum(l, 'deduction'), neg) : '') },
      { h: ['LEASE', 'VOLUME'], x: 530, right: true, v: (l) => money(l.volume, neg) }, { h: ['', 'PRICE'], x: 562, right: true, v: (l) => price(l.price) }, { h: ['LEASE', 'REVENUE'], x: 606, right: true, v: (l) => money(l.gross, neg) },
    ], 670, { group: true, step: 11, prop: (p) => `${p.name} (${p.no}), ${p.county} COUNTY, KS`, each: (name, y) => { const ls = t.lines.filter((l) => l.property === name); put(c, 'PROPERTY TOTAL', 105, y); put(c, money(cents(ls.reduce((s, l) => s + l.ownerNet, 0)), neg), 300, y, true); put(c, money(cents(ls.reduce((s, l) => s + l.ownerGross, 0)), neg), 350, y, true); return y - 13 } })
    put(c, 'Payment Amount', 200, y); put(c, money(t.checkTotal, neg), 300, y, true)
  },
  // --- second set aside: written after the first score and before the fixes that followed it ---
  ledger(c, t, k, neg) { // one column of labels and amounts for every sale, no table at all
    let y = 670
    for (const l of t.lines) {
      const p = t.props.find((p) => p.name === l.property)!
      put(c, `Lease name ${p.name}`, 40, y); put(c, `Lease no ${p.no}`, 230, y); put(c, `${p.county} Co., Kansas`, 340, y); y -= 11
      put(c, date(l.month, k), 40, y); put(c, l.product === 'oil' ? 'Crude oil' : 'Natural gas', 100, y); put(c, `${money(l.volume, neg)} ${l.product === 'oil' ? 'bbl' : 'mcf'}`, 260, y, true); put(c, `@ ${price(l.price)}`, 320, y, true); put(c, money(l.gross, neg), 420, y, true); y -= 11
      put(c, `Your interest ${l.decimal.toFixed(8)}`, 60, y); put(c, money(l.ownerGross, neg), 520, y, true); y -= 11
      for (const x of l.charges) { put(c, `Less ${WORDS[x.code]!.toLowerCase()}`, 60, y); put(c, money(x.amount, neg), 520, y, true); y -= 11 }
      put(c, 'You were paid', 60, y); put(c, money(l.ownerNet, neg), 520, y, true); y -= 15
    }
    put(c, 'Total for this check', 60, y); put(c, money(t.checkTotal, neg), 520, y, true)
  },
  codesfirst(c, t, k, neg) { // property and county in columns, money before volume, charges in named columns
    const by = (l: TLine, code: string) => { const x = l.charges.find((x) => x.code === code); return x ? money(x.amount, neg) : '' }
    const y = table(c, t, [
      { h: ['Well #'], x: 24, v: (_, p) => p.no }, { h: ['Well Name'], x: 62, v: (_, p) => p.name }, { h: ['Cnty'], x: 140, v: (_, p) => p.county }, { h: ['Sales Mo'], x: 186, v: (l) => date(l.month, k + 1) },
      { h: ['Prd'], x: 226, v: (l) => (l.product === 'oil' ? 'OIL' : 'GAS') }, { h: ['8/8ths', 'Value'], x: 288, right: true, v: (l) => money(l.gross, neg) }, { h: ['Rev Int'], x: 332, right: true, v: (l) => l.decimal.toFixed(8) }, { h: ['8/8ths', 'Vol'], x: 370, right: true, v: (l) => money(l.volume, neg) },
      { h: ['Avg', 'Price'], x: 400, right: true, v: (l) => price(l.price) }, { h: ['Your', 'Value'], x: 438, right: true, v: (l) => money(l.ownerGross, neg) }, { h: ['Sev'], x: 464, right: true, v: (l) => by(l, 'SEV') }, { h: ['Cons'], x: 486, right: true, v: (l) => by(l, 'CONS') },
      { h: ['Gath'], x: 514, right: true, v: (l) => by(l, 'GATH') }, { h: ['Comp'], x: 540, right: true, v: (l) => by(l, 'COMP') }, { h: ['Mkt/Trn'], x: 566, right: true, v: (l) => by(l, 'MKTG') || by(l, 'TRAN') }, { h: ['Your', 'Net'], x: 604, right: true, v: (l) => money(l.ownerNet, neg) },
    ], 670, { group: false, step: 12 })
    put(c, 'Check Total', 470, y); put(c, money(t.checkTotal, neg), 604, y, true)
  },
  yours(c, t, k, neg) { // the owner's volume and money only: the well's figures are never printed
    const y = table(c, t, [
      { h: ['PROD MONTH'], x: 40, v: (l) => date(l.month, k + 2) }, { h: ['PRODUCT'], x: 110, v: (l) => (l.product === 'oil' ? 'OIL' : 'GAS') }, { h: ['LEASE VOL'], x: 215, right: true, v: (l) => money(l.volume, neg) }, { h: ['DEC INT'], x: 275, right: true, v: (l) => l.decimal.toFixed(8) },
      { h: ['PRICE'], x: 325, right: true, v: (l) => price(l.price) }, { h: ['GROSS TO OWNER'], x: 400, right: true, v: (l) => money(l.ownerGross, neg) }, { h: ['TAX WITHHELD'], x: 465, right: true, v: (l) => money(-sum(l, 'tax'), neg) }, { h: ['DEDUCTIONS'], x: 525, right: true, v: (l) => money(-sum(l, 'deduction'), neg) }, { h: ['NET TO OWNER'], x: 590, right: true, v: (l) => money(l.ownerNet, neg) },
    ], 670, { group: true, step: 12, prop: (p) => `PROPERTY ${p.no} - ${p.name} - ${p.county} CO KS` })
    put(c, 'TOTAL NET TO OWNER', 420, y); put(c, money(t.checkTotal, neg), 590, y, true)
  },
  // --- third set aside: written after the second score and before the fixes that followed it ---
  detail(c, t, k, neg) { // both the well's and the owner's columns, wide, with interest type and heat factor
    const y = table(c, t, [
      { h: ['Production', 'Date'], x: 24, v: (l) => date(l.month, k + 4) }, { h: ['', 'Product'], x: 72, v: (l) => (l.product === 'oil' ? 'OIL' : 'GAS') }, { h: ['Interest', 'Type'], x: 108, v: () => 'RI' }, { h: ['Owner', 'Percent'], x: 180, right: true, v: (l) => l.decimal.toFixed(8) },
      { h: ['Property', 'Volume'], x: 228, right: true, v: (l) => money(l.volume, neg) }, { h: ['', 'Price'], x: 262, right: true, v: (l) => price(l.price) }, { h: ['Property', 'Value'], x: 316, right: true, v: (l) => money(l.gross, neg) },
      { h: ['Property', 'Taxes'], x: 362, right: true, v: (l) => money(cents(sum(l, 'tax') / l.decimal), neg) }, { h: ['Property', 'Costs'], x: 410, right: true, v: (l) => money(cents(sum(l, 'deduction') / l.decimal), neg) },
      { h: ['Owner', 'Value'], x: 458, right: true, v: (l) => money(l.ownerGross, neg) }, { h: ['Owner', 'Taxes'], x: 498, right: true, v: (l) => money(sum(l, 'tax'), neg) }, { h: ['Owner', 'Costs'], x: 542, right: true, v: (l) => money(sum(l, 'deduction'), neg) }, { h: ['Owner', 'Net Value'], x: 594, right: true, v: (l) => money(l.ownerNet, neg) },
    ], 670, { group: true, step: 11, prop: (p) => `Property Name: ${p.name}     State: KS     County: ${p.county}     Property ID: ${p.no}` })
    put(c, 'Owner Net Total', 440, y); put(c, money(t.checkTotal, neg), 594, y, true)
  },
  halves(c, t, k, neg) { // a heading over each half of the page, with the same words repeated under both
    put(c, 'WHOLE LEASE', 250, 686, false, true); put(c, 'PAYEE SHARE', 470, 686, false, true)
    const y = table(c, t, [
      { h: ['LEASE'], x: 24, v: (_, p) => p.name }, { h: ['MM/YY'], x: 112, v: (l) => date(l.month, k * 6) }, { h: ['P'], x: 146, v: (l) => (l.product === 'oil' ? 'O' : 'G') },
      { h: ['QTY'], x: 205, right: true, v: (l) => money(l.volume, neg) }, { h: ['PRICE'], x: 240, right: true, v: (l) => price(l.price) }, { h: ['VALUE'], x: 300, right: true, v: (l) => money(l.gross, neg) }, { h: ['TAX'], x: 345, right: true, v: (l) => money(cents(sum(l, 'tax') / l.decimal), neg) }, { h: ['DED'], x: 390, right: true, v: (l) => money(cents(sum(l, 'deduction') / l.decimal), neg) },
      { h: ['OWN DEC'], x: 440, right: true, v: (l) => l.decimal.toFixed(8) }, { h: ['VALUE'], x: 486, right: true, v: (l) => money(l.ownerGross, neg) }, { h: ['TAX'], x: 520, right: true, v: (l) => money(sum(l, 'tax'), neg) }, { h: ['DED'], x: 556, right: true, v: (l) => money(sum(l, 'deduction'), neg) }, { h: ['NET'], x: 600, right: true, v: (l) => money(l.ownerNet, neg) },
    ], 670, { group: false, step: 12 })
    put(c, 'CHECK TOTAL', 470, y); put(c, money(t.checkTotal, neg), 600, y, true)
  },
  under(c, t, k, neg) { // the net is on the sale's own row and the charges are explained under it
    const y = table(c, t, [
      { h: ['Sale Month'], x: 60, v: (l) => date(l.month, k + 2) }, { h: ['Commodity'], x: 130, v: (l) => (l.product === 'oil' ? 'Oil' : 'Gas') }, { h: ['Units Sold'], x: 240, right: true, v: (l) => money(l.volume, neg) }, { h: ['Unit Price'], x: 295, right: true, v: (l) => price(l.price) }, { h: ['Sales Value'], x: 370, right: true, v: (l) => money(l.gross, neg) },
      { h: ['Ownership'], x: 435, right: true, v: (l) => l.decimal.toFixed(8) }, { h: ['Your Gross'], x: 500, right: true, v: (l) => money(l.ownerGross, neg) }, { h: ['Your Net'], x: 570, right: true, v: (l) => money(l.ownerNet, neg) },
    ], 670, { group: true, step: 11, prop: (p) => `${p.name}  -  ${p.county} County, Kansas  -  Lease ${p.no}`, after: (l, y) => { for (const x of l.charges) { put(c, x.kind === 'tax' ? 'Tax:' : 'Deduction:', 130, y); put(c, WORDS[x.code]!.toLowerCase(), 185, y); put(c, money(x.amount, neg), 500, y, true); y -= 11 } return y - 3 }, each: (name, y) => { put(c, `Total ${name}`, 130, y); put(c, money(cents(t.lines.filter((l) => l.property === name).reduce((s, l) => s + l.ownerNet, 0)), neg), 570, y, true); return y - 12 } })
    put(c, 'Net Check', 480, y); put(c, money(t.checkTotal, neg), 570, y, true)
  },
}
export const DEV = ['wide', 'codes', 'flat', 'pairs'], HELD = ['story', 'small', 'split'], HELD2 = ['ledger', 'codesfirst', 'yours'], HELD3 = ['detail', 'halves', 'under']

export async function statement(layout: string, seed: number): Promise<{ pdf: Uint8Array; truth: Truth }> {
  const r = rng(seed * 7919 + layout.length * 31 + layout.charCodeAt(0)), doc = await PDFDocument.create()
  const k = Math.floor(r() * 60), t = truth(r, layout), F = [[StandardFonts.Helvetica, StandardFonts.HelveticaBold], [StandardFonts.TimesRoman, StandardFonts.TimesRomanBold], [StandardFonts.Courier, StandardFonts.CourierBold]][layout === 'split' || layout === 'flat' || layout === 'small' ? k % 2 : k % 3]!
  const c: Ctx = { page: doc.addPage([612, 792]), f: await doc.embedFont(F[0]!), b: await doc.embedFont(F[1]!), size: F[0] === StandardFonts.Courier ? 6.5 : layout === 'split' ? 7 : 8, r }
  top(c, t, k); LAYOUTS[layout]!(c, t, k, (['lead', 'trail', 'paren'] as const)[k % 3]!)
  const { props: _, ...truthOnly } = t
  return { pdf: await doc.save(), truth: truthOnly }
}
