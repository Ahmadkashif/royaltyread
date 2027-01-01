import { describe, expect, it } from 'vitest'
import { explain, payDays } from '../../src/engine/money/change.ts'
import { answerDue, letter, problems } from '../../src/engine/money/letter.ts'
import { cents } from '../../src/engine/money/month.ts'
import { questions } from '../../src/engine/money/questions.ts'
import { compare, NotThatFile, readStateFile, suggest } from '../../src/engine/money/state.ts'
import type { Check, Paid } from '../../src/engine/money/types.ts'
import { year } from '../../src/engine/money/year.ts'

let n = 0
const line = (x: Partial<Paid> = {}): Paid => {
  const l = { id: `l${++n}`, lease: 'A', property: 'BECKER A', month: '2026-06', product: 'gas' as const, volume: 1000, price: 3, decimal: 0.125, charges: [], checkId: '', checkDate: '', sums: { price: true, share: true, net: true }, ...x }
  const gross = x.gross ?? cents(l.volume! * l.price!), ownerGross = x.ownerGross ?? cents(gross * l.decimal!)
  return { ...l, gross, ownerGross, ownerNet: x.ownerNet ?? cents(ownerGross - l.charges.reduce((t, c) => t + c.amount, 0)) } as Paid
}
const check = (id: string, date: string, lines: Paid[], other: Check['other'] = []): Check => ({ id, payerId: 'P', date, other, total: cents(lines.reduce((t, l) => t + (l.ownerNet ?? 0), 0) + other.reduce((t, o) => t + o.amount, 0)), lines: lines.map((l) => ({ ...l, checkId: id, checkDate: date })) })
const gath = (amount: number, code = 'Gathering') => ({ kind: 'deduction' as const, code, amount })
const names = new Map([['A', 'Becker A'], ['B', 'Voth B']])

describe('why a check changed', () => {
  it('splits a change into volume, price and deductions', () => {
    const c = explain(check('2', '2026-08-25', [line({ month: '2026-07', volume: 800, price: 2.5, charges: [gath(20)] })]), check('1', '2026-07-25', [line()]))
    expect(Object.fromEntries(c.parts.map((p) => [p.reason, p.amount]))).toEqual({ volume: -75, price: -50, deductions: -20 })
    expect(c.difference).toBe(-145)
  })
  it('adds up to the cent on 3,000 random pairs of checks', () => {
    let s = 7; const r = () => (s = (s * 48271) % 2147483647) / 2147483647
    for (let k = 0; k < 3000; k++) {
      const make = (month: string) => Array.from({ length: 1 + Math.floor(r() * 4) }, () => line({ lease: r() < 0.5 ? 'A' : 'B', product: r() < 0.5 ? 'oil' : 'gas', month, volume: (r() < 0.1 ? -1 : 1) * cents(1 + r() * 5000), price: Number((1 + r() * 80).toFixed(4)), decimal: r() < 0.8 ? 0.0625 : 0.05, charges: r() < 0.5 ? [gath(cents(r() * 40)), { kind: 'tax', code: '', amount: cents(r() * 9) }] : [], ...(r() < 0.05 ? { volume: null, gross: 100, ownerGross: 6.25 } : {}) }))
      const c = explain(check('2', '2026-08-25', make('2026-07'), r() < 0.3 ? [{ label: 'Interest', amount: cents(r() * 30) }] : []), check('1', '2026-07-25', make('2026-06')))
      expect(cents(c.parts.reduce((t, p) => t + p.amount, 0))).toBe(c.difference)
    }
  })
  it('calls a second payment for a month already paid a correction', () => {
    const c = explain(check('2', '2026-08-25', [line({ month: '2026-07' }), line({ month: '2026-06', volume: -1000 }), line({ month: '2026-06', volume: 1100 })]), check('1', '2026-07-25', [line()]))
    expect(c.parts).toMatchObject([{ reason: 'corrections', amount: 37.5 }])
  })
  it('takes checks of one day as one payment', () => {
    const one = check('1', '2026-07-25', [line()]), two = check('2', '2026-07-25', [line({ lease: 'B' })], [{ label: 'Interest', amount: 2 }]), next = check('3', '2026-08-25', [line({ month: '2026-07' }), line({ lease: 'B', month: '2026-07', volume: 800 })])
    for (const cs of [[one, two, next], [two, one, next]]) {
      const days = payDays(cs), c = explain(days[1]!, days[0]!, days.slice(0, 1))
      expect(days.map((d) => [d.total, d.of.length])).toEqual([[752, 2], [675, 1]]); expect(c.difference).toBe(-77)
      expect(c.parts.map((p) => [p.reason, p.lease, p.amount])).toEqual([['volume', 'B', -75], ['other', '', -2]])
    }
  })
  it('says when a lease started or stopped paying', () => {
    const c = explain(check('2', '2026-08-25', [line({ lease: 'B', month: '2026-07' })]), check('1', '2026-07-25', [line({ price: 4 })]))
    expect(c.parts.map((p) => [p.reason, p.amount])).toEqual([['stopped', -500], ['started', 375]])
  })
})

const HEAD = 'LEASE KID,LEASE,DOR_CODE,API_NUMBER,FIELD,PRODUCING_ZONE,OPERATOR,COUNTY,TOWNSHIP,TWN_DIR,RANGE,RANGE_DIR,SECTION,SPOT,LATITUDE,LONGITUDE,MONTH-YEAR,PRODUCT,WELLS,PRODUCTION,URL'
const row = (id: string, name: string, month: string, product: string, volume: string, county = 'Barber') => `"${id}","${name}","900${id}","","Example Field","","Example Operating, LLC","${county}","31","S","12","W","4","NE","37.1","-98.6","${month}","${product}","1","${volume}",""`
describe('the state file', () => {
  const file = readStateFile([HEAD, row('1', 'BECKER A', '0-2026', 'G', '9000'), row('1', 'BECKER A', '-1-2026', 'G', '1'), row('1', 'BECKER A', '5-2026', 'G', '1,000'), row('1', 'BECKER A', '6-2026', 'G', '900'), row('1', 'BECKER A', '6-2026', 'G', '300'), row('1', 'BECKER A', '6-1980', 'G', '5'), row('2', 'BECKER B', '6-2026', 'G', '400'), row('2', 'BECKER B', 'x', 'G', '4'), ''].join('\r\n'))
  it('keeps months, adds zones together, and leaves out totals and figures before 1987', () => {
    expect(file.figures).toEqual([{ leaseId: '1', month: '2026-05', product: 'gas', volume: 1000 }, { leaseId: '1', month: '2026-06', product: 'gas', volume: 1200 }, { leaseId: '2', month: '2026-06', product: 'gas', volume: 400 }])
    expect(file.skipped).toEqual({ old: 1, unreadable: 1 })
    expect(file.leases[0]).toMatchObject({ operator: 'Example Operating, LLC', legal: 'NE Section 4, T31S, R12W' })
  })
  it('refuses another file in plain words', () => { expect(() => readStateFile('a,b\n1,2')).toThrow(NotThatFile) })
  it('refuses a file with too many leases', () => { expect(() => readStateFile([HEAD, ...Array.from({ length: 201 }, (_, i) => row(String(i), 'X', '6-2026', 'O', '1'))].join('\n'))).toThrow(/your own lease/) })
  it('suggests the lease with the right letter and volume first, and gives reasons', () => {
    const m = suggest({ name: 'BECKER "B" LEASE', county: 'BARBER' }, [line({ volume: 398 })], file.leases, file.figures)
    expect(m[0]!.lease.leaseId).toBe('2'); expect(m[0]!.reasons).toEqual(['Same name', 'Same county: Barber', 'Volumes within 10% in 1 of 1 month'])
    expect(m[1]!.against).toContain('The letters or numbers after the name differ')
  })
  it('compares by month inside the months that were paid', () => {
    expect(compare([line({ month: '2026-05' }), line({ month: '2026-06', volume: 700 })], file.figures.filter((f) => f.leaseId === '1')).map((r) => [r.month, r.paid, r.state])).toEqual([['2026-05', 1000, 1000], ['2026-06', 700, 1200]])
  })
})

describe('questions', () => {
  const ask = (cs: Check[], state = new Map()) => questions(cs, names, state)
  it('has none for two ordinary checks', () => { expect(ask([check('1', '2026-07-25', [line({ charges: [gath(10)] })]), check('2', '2026-08-25', [line({ month: '2026-07', charges: [gath(11)] })])])).toEqual([]) })
  it('finds a new charge, a changed share and a late payment', () => {
    const q = ask([check('1', '2026-07-25', [line()]), check('2', '2026-11-25', [line({ month: '2026-07', decimal: 0.12, charges: [gath(30)] })])])
    expect(q.map((x) => x.kind)).toEqual(['decimal', 'new-deduction', 'late']); expect(q[1]!.asks).toEqual(['deductions'])
  })
  it('never asks as if a later month came before an earlier one', () => {
    const july = check('1', '2026-09-25', [line({ month: '2026-07', charges: [gath(5)] })]), august = check('2', '2026-09-25', [line({ month: '2026-08', decimal: 0.12, charges: [gath(60), gath(9, 'Fuel')] })]), september = check('3', '2026-10-25', [line({ month: '2026-09', decimal: 0.12, charges: [gath(60), gath(9, 'Fuel')] })])
    const both = [[july, august, september], [august, july, september]].map((cs) => ask(cs).map((q) => [q.kind, q.months, q.why]))
    expect(both[0]).toEqual(both[1]); expect(both[0]!.map((q) => q[0])).toEqual(['decimal', 'new-deduction'])
    expect(both[0]![0]![2]).toBe('It was 0.125 for July 2026 and 0.12 for August 2026.'); expect(both[0]![1]![2]).toContain('$9.00 came out of your share for August 2026')
  })
  it('asks about a larger deduction in the month it grew, whichever check of that day came first', () => {
    const june = check('0', '2026-07-25', [line({ charges: [gath(10)] })]), july = check('1', '2026-09-25', [line({ month: '2026-07', charges: [gath(10)] })]), august = check('2', '2026-09-25', [line({ month: '2026-08', charges: [gath(60)] })])
    for (const cs of [[june, july, august], [june, august, july]]) { const q = ask(cs); expect(q.map((x) => x.kind)).toEqual(['larger-deduction']); expect(q[0]!.why).toBe('They took 16% of your share for August 2026, or $60.00. Before that they took about 3%.'); expect(q[0]!.lines).toHaveLength(3) }
  })
  it('puts an older month that is paid late in its place, on any day', () => {
    const q = ask([check('1', '2026-08-25', [line({ month: '2026-05', decimal: 0.1 }), line({ month: '2026-07', charges: [gath(10)] })]), check('2', '2026-09-25', [line({ month: '2026-06', decimal: 0.1, charges: [gath(60)] }), line({ month: '2026-08', charges: [gath(10)] })])])
    expect(q.filter((x) => x.kind === 'decimal').map((x) => x.why)).toEqual(['It was 0.1 for June 2026 and 0.125 for July 2026.'])
    expect(q.filter((x) => x.kind === 'new-deduction').map((x) => x.months)).toEqual([['2026-07']])
  })
  it('never names months backwards, in 2,000 random books', () => {
    let s = 11; const r = (k: number) => (s = (s * 48271) % 2147483647) % k
    for (let k = 0; k < 2000; k++) {
      const q = ask(Array.from({ length: 2 + r(4) }, (_, i) => check(String(i), `2026-0${7 + r(2)}-25`, Array.from({ length: 1 + r(3) }, () => line({ month: `2026-0${1 + r(6)}`, decimal: r(2) ? 0.1 : 0.12, charges: r(2) ? [gath(r(90))] : [] })))))
      for (const x of q) if (x.kind === 'decimal') { const [a, b] = [...x.why.matchAll(/for (\w+ \d{4})/g)].map((m) => +new Date(`1 ${m[1]}`)); expect(a!).toBeLessThanOrEqual(b!) }
    }
  })
  it('does not ask about gas a little under the state figure, and does ask about a large gap', () => {
    const f = [{ month: '2026-06', product: 'gas' as const, volume: 1050 }], g = [{ ...f[0]!, volume: 1500 }]
    expect(ask([check('1', '2026-07-25', [line()])], new Map([['A', f]]))).toEqual([])
    expect(ask([check('1', '2026-07-25', [line()])], new Map([['A', g]]))[0]).toMatchObject({ kind: 'state-volume', why: 'Over 1 month you were paid on 1,000 mcf. The state has 1,500. That is 33% less.' })
  })
  it('waits for three months of oil, because oil sits in tanks', () => { expect(ask([check('1', '2026-07-25', [line({ product: 'oil', price: 70 })])], new Map([['A', [{ month: '2026-06', product: 'oil', volume: 2000 }]]]))).toEqual([]) })
  it('finds a month the state has and the checks do not', () => { expect(ask([check('1', '2026-07-25', [line({ month: '2026-04' }), line({ month: '2026-06' })])], new Map([['A', [{ month: '2026-05', product: 'gas', volume: 900 }]]])).map((q) => q.kind)).toContain('missing-month') })
  it('never says a payment is wrong or unlawful', () => {
    const q = ask([check('1', '2026-07-25', [line(), line({ lease: 'B', price: 1 })]), check('2', '2026-12-25', [line({ month: '2026-07', volume: -5, charges: [gath(1, 'Fuel or loss')], sums: { price: false, share: true, net: true } }), line({ month: '2026-08', decimal: 0.1, volume: null, gross: 5, ownerGross: 1 })])])
    expect(q.length).toBeGreaterThan(4)
    for (const x of q) expect(`${x.title} ${x.why} ${x.note}`).not.toMatch(/\b(illegal|unlawful|cheat|stolen|underpaid|owe[sd]?|wrong|violat)/i)
  })
})

describe('the letter', () => {
  const base = { owner: { name: 'Sample Owner', address: '100 Example St\nHays, KS 67601', number: '88123' }, payer: { name: 'Example Operating LLC', address: 'PO Box 1\nWichita, KS 67201' }, lease: { name: 'Becker A', number: '1001', county: 'Barber', legal: '' }, months: ['2026-06', '2026-07'], asks: ['deductions' as const, 'state-volumes' as const], date: '2026-12-31' }
  it('names the law, the lease, the months and the items', () => {
    const t = letter(base); expect(problems(base)).toEqual([])
    for (const x of ['K.S.A. 55-1622', 'Becker A', 'June 2026 to July 2026', 'amount and purpose of each deduction', 'within 60 days', 'By certified mail']) expect(t).toContain(x)
    expect(t).not.toMatch(/\b(demand|illegal|owe|violat|fail|lawsuit)/i)
  })
  it('stops months the law leaves out', () => { expect(problems({ ...base, months: ['2025-11', '2025-12'] })).toEqual(['The law covers the 12 months before the request. Leave out November 2025.']) })
  it('counts 60 days', () => { expect(answerDue('2026-12-31')).toBe('2027-03-01'); expect(answerDue('2026-12-31', '2027-01-04')).toBe('2027-03-05') })
})

it('year totals equal the checks and name the months without one', () => {
  const y = year([check('0', '2025-12-25', [line()]), ...['01', '02', '04', '05', '06'].map((m) => check(m, `2026-${m}-25`, [line({ charges: [gath(5)] })], [{ label: 'Interest', amount: 1 }]))], 2026)
  expect(y.payers).toEqual([{ payerId: 'P', checks: 5, gross: 1875, taxes: 0, deductions: 25, net: 1850, other: 5, checksTotal: 1855, unexplained: 0, quiet: ['2026-03'] }])
})
