import { solve, type Hint, type Hinted } from './solve.ts'
import { numbersIn, toDate, toMonth, toNumber, toRows, type Row } from './tokens.ts'
import type { Product, SaleLine, Stub, Word } from './types.ts'
import { chargeFor, hintFor, interestFor, productFor, KANSAS, STATES } from './words.ts'

const TOTAL = /\b(sub-?total|totals?|ytd|year.to.date|net amount paid|amount paid|check amount|net check|balance|withhold|interest paid|backup|miscellaneous|legend|codes?:)\b/i
const cents = (x: number) => Math.round(x * 100) / 100

/** Read a statement from its words and where they sit. */
export function readStub(words: Word[]): Stub {
  return parts(words, solve)
}

type Solver = (nums: Hinted[]) => ReturnType<typeof solve>

/** Split the page into sales, and hand the numbers of each to the solver. */
export function parts(words: Word[], solver: Solver): Stub {
  // Lines drawn with characters are not words.
  const rows = toRows(words.filter((w) => !/^[_|=]+$/.test(w.text)))
  const heads = headings(rows)
  const lines: SaleLine[] = []
  const style = dateStyle(rows)
  let prop = blankProperty(), start = -1, month = '', product: Product | null = null

  const close = (end: number) => {
    if (start < 0) return
    const line = entry(rows.slice(start, end), start, heads, prop, month, product, solver)
    if (line) lines.push(line)
    start = -1
  }
  rows.forEach((row, i) => {
    if (heads.rows.has(i)) return close(i)
    const nums = numbersIn([row]), when = saleMonth(row, style), kind = productIn(row)
    const letters = row.words.filter((w) => /[a-z]{2,}/i.test(w.text) && !toMonth(w.text)).length
    if (TOTAL.test(row.text) && !(when && nums.length > 4)) return close(i)
    if (when && nums.length >= 2 && !/check|date|owner|page/i.test(row.text.slice(0, 24))) {
      close(i)
      start = i; month = when.month; if (kind) product = kind
      const own = propertyIn(row, when.word)
      if (own) prop = { ...blankProperty(), ...own }
      return
    }
    const section = /^(?:.*\bcalculations?\b.*-\s*)?(oil|gas|ngl)s?$/i.exec(row.text.replace(/_/g, '').trim())
    if (section) { close(i); product = section[1]!.toLowerCase() as Product; return }
    // A second product under the same month, printed without the month.
    if (start >= 0 && kind && nums.some((n) => n.places >= 6) && nums.length >= 5) { close(i); start = i; product = kind; return }
    if (nums.filter((n) => n.places === 2 || n.places >= 5).length <= 1 && letters >= 1 && !chargeRow(row)) {
      const p = property(row)
      if (p) { close(i); prop = /^(opr|operator)\b/i.test(row.text) ? prop : { ...prop, ...(p.name ? blankProperty() : {}), ...p }; product = null }
    }
  })
  close(rows.length)

  return finishStub(rows, lines)
}

type Property = { name: string; no: string; county: string; state: string }
const blankProperty = (): Property => ({ name: '', no: '', county: '', state: '' })

const UNIT = /^(mcf|bbls?|gals?|mmbtu|uom|gallons|barrels)$/i
const chargeRow = (row: Row) => {
  const n = row.words.findIndex((w) => toNumber(w.text)), lead = row.words.slice(0, Math.max(n, 0)).map((w) => w.text).join(' ')
  return n > 0 && n <= 6 && (!!chargeFor(row.words[0]!.text) || !!chargeFor(lead) || /^(net\b|you (were|are) paid|you receive|your (net|interest|share|decimal))/i.test(lead))
}

/** Property number, name, county and state from a row that heads its sales. */
export function property(row: Row): Partial<Property> | null {
  let s = row.text.replace(/_/g, ' ')
  if (/^(opr|operator|owner|page|check|keep|volume|payment|statement|p\.? ?o\.? box|phone|email|questions|for |if |please|legend|product codes|interest types|total|year)\b/i.test(s) || /@|\bwww\.|\(\d{3}\)/.test(s)) return null
  const out: Partial<Property> = {}
  s = s.replace(/\bKansas\b/gi, 'KS')
  s = s.replace(/\b(?:property|lease|well)\s*(?:no\.?|number|nbr|id|#)\s*:?\s*([A-Z]?\d{3,}[\w.-]*)/i, (all, n: string, at: number) => (at > 0 ? ` (${n}) ` : all))
  s = s.replace(/\bOPR?(?:ERATOR)?\s*[-:]\s*.*$/i, '')
  let m = /\b(?:ST|State)\s*[-:]\s*([A-Z]{2})\b/i.exec(s)
  if (m) { out.state = m[1]!.toUpperCase(); s = s.replace(m[0], ' ') }
  m = /\b(?:CNTY|CNTY\/PARISH|COUNTY|CO|PARISH)\s*[-:]\s*([A-Z][A-Z .']+?)(?=\s{2,}|,|\s+(?:ST|State)\b|$)(?:\s*,\s*([A-Z]{2})\b)?/i.exec(s)
  if (m) { out.county = m[1]!.trim(); if (m[2]) out.state ??= m[2].toUpperCase(); s = s.replace(m[0], ' ') }
  m = /\b([A-Z][A-Z.']+(?: [A-Z][A-Z.']+)?)(?: County| Co\.?)?\s*,\s*([A-Z]{2})\b/i.exec(s)
  if (m && STATES.has(m[2]!.toUpperCase()) && !/,?\s*[A-Z]{2}\.?\s+\d{5}(-\d{4})?\s*$/.test(s)) {
    out.state ??= m[2]!.toUpperCase()
    const words = row.words, last = m[1]!.replace(/\s+(county|co\.?|parish)$/i, '').split(' ').at(-1)!.toLowerCase(), at = words.findLastIndex((w) => w.text.replace(/,$/, '').toLowerCase() === last)
    // "SMITH ELLIS, KS": the county starts after the last wide space.
    const gap = (i: number) => (i > 0 ? (words[i]!.x0 - words[i - 1]!.x1) / (words[i]!.y1 - words[i]!.y0) : 9)
    const from = at > 0 && gap(at) < 0.8 && (TWO_WORDS.test(words[at - 1]!.text) || (gap(at - 1) > 1.5 && !/[#\d]/.test(words[at - 1]!.text))) ? at - 1 : at
    out.county ??= at >= 0 ? words.slice(from, at + 1).map((w) => w.text).join(' ').replace(/,$/, '') : m[1]!
    s = s.replace(new RegExp(`${esc(out.county!)}(?: County| Co\\.?)?\\s*,\\s*${m[2]}`, 'i'), ' ')
  }
  if (!out.county) {
    const at = row.words.findLastIndex((w, i) => i > 0 && KANSAS.has(w.text.replace(/[,.]$/, '').toUpperCase()) && (/^(co\.?|county)\b/i.test(row.words[i + 1]?.text ?? '') || w.x0 - row.words[i - 1]!.x1 > (w.y1 - w.y0) * 0.9))
    if (at > 0) {
      out.county = row.words[at]!.text.replace(/[,.]$/, '')
      const had = s; s = s.replace(new RegExp(`[-,\\s]*\\b${esc(out.county)}\\b,?(?:\\s+(?:county|co)\\b\\.?)?(?:[,\\s]+KS\\b)?`, 'i'), ' ')
      if (/\bKS\b/.test(had)) out.state ??= 'KS'
    }
  }
  s = s.replace(/^\s*(property|lease|well|unit)?\s*(name|number|no\.?|#|id)?\s*(\/\s*name)?\s*[:#-]\s*/i, '').replace(/\b(property|lease|well)\s*(name|number|no\.?|#)\s*:?/gi, ' ').trim().replace(/^(property|lease|well)\s+(?=\w*\d{3,}\w*[\s-])/i, '').replace(/^(\w*\d{3,}\w*)\s*-\s+/, '$1 ').replace(/[-\s]+(?:lease|property|well)\s+([A-Z]?\d{4,}\w*)\s*$/i, ' ($1)')
  m = /^((?=[\w./-]*\d)[A-Z]{0,4}[\d][\w./-]*)(?:\s+(?=[A-Z]?\d{3,}\b)([A-Z]?\d{3,}))?\s+(?=.*[A-Z]{2})/i.exec(s)
  if (m) { out.no = [m[1], m[2]].filter(Boolean).join(' '); s = s.slice(m[0].length) }
  // The number can also follow the name: "SMITH A  NO. 301557" or "SMITH A (301557)".
  m = /\s*(?:\(\s*(?:no\.?|#)?\s*([A-Z]?\d{4,}[\w.-]*)\s*\)|\b(?:no|nbr|number|id|property id|lease no)\b\.?\s*:?\s*([A-Z]?\d{3,}[\w.-]*))/i.exec(s)
  if (m && !out.no) { out.no = (m[1] ?? m[2])!; s = s.replace(m[0], ' ') }
  // A picture is sometimes read as "Couny:", which the rules above do not know.
  const name = s.replace(/\s+C[ou]{1,2}n?t?y\s*:.*$/i, '').replace(/\s+/g, ' ').replace(/^[-:,\s]+|[-:,\s]+$/g, '')
  if (/[a-z]{2}/i.test(name) && name.length < 60) out.name = name
  return out.name || out.county ? out : null
}
/** First words of counties whose names have two words, such as "San Juan" and "Palo Pinto". */
const TWO_WORDS = /^(san|santa|el|la|le|los|de|van|new|fort|palo|rio|grand|st\.?|ste\.?|saint|jim|deaf|tom|val|live|red|roger|little|big|golden|hot|east|west|upper|mc|jeff|pine|white|sweet|blue|clear)$/i
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The property printed on the same row as the sale, as in a spreadsheet. */
function propertyIn(row: Row, month: Word): Partial<Property> | null {
  const text: Word[] = []
  for (const w of row.words) {
    if (w === month) { if (text.length) break; continue }
    if (/^(natural|crude)$/i.test(w.text)) continue
    if (/[a-z]{2}/i.test(w.text) && !productFor(w.text) && !interestFor(w.text) && !chargeFor(w.text) && !toMonth(w.text) && !UNIT.test(w.text)) text.push(w)
    else if (text.length && w.x0 - text.at(-1)!.x1 < (w.y1 - w.y0) * 0.95 && !/\.\d{2}/.test(w.text)) text.push(w)
    else if (text.length) break
    else if (/^[\dA-Z./-]*\d[\dA-Z./-]*$/i.test(w.text) && !/\.\d/.test(w.text) && w.x0 < month.x0) text.push(w)
  }
  if (!text.some((w) => /[a-z]{2}/i.test(w.text))) return null
  return property({ ...row, words: text, text: text.map((w) => w.text).join(' ') })
}

const productIn = (row: Row) => {
  for (const w of row.words) { const p = productFor(w.text); if (p && !/^[cp]$/i.test(w.text)) return p }
  // A camera reads the code O as a zero. No amount is printed as a lone 0 straight after the month.
  const m = row.words.findIndex((w) => toMonth(w.text))
  if (m >= 0 && row.words[m + 1]?.text === '0') return 'oil'
  return null
}

/** The way this statement prints sale months, so that a lease called "Smith 1-22" is not taken for January 2022. */
function dateStyle(rows: Row[]) {
  const shape = (s: string) => s.replace(/\d/g, '9').replace(/[a-z]+/gi, 'a')
  const votes = new Map<string, number>()
  for (const r of rows) if (numbersIn([r]).length >= 3) for (const w of r.words) if (plausible(w.text)) {
    const k = shape(w.text).replace(/^9(?=[/-])/, '99')
    votes.set(k, (votes.get(k) ?? 0) + (/^99-99$/.test(k) ? 0.4 : 1))
  }
  const top = [...votes].sort((a, b) => b[1] - a[1])[0]?.[0]
  return (s: string) => plausible(s) && (!top || shape(s).replace(/^9(?=[/-])/, '99') === top)
}
const plausible = (s: string) => { const m = toMonth(s); return !!m && +m.slice(0, 4) >= 1990 && +m.slice(0, 4) <= new Date().getFullYear() + 1 }

function saleMonth(row: Row, style: (s: string) => boolean) {
  const word = row.words.find((w) => style(w.text))
  return word ? { word, month: toMonth(word.text)! } : null
}

type Heads = { rows: Set<number>; at: (row: number, x0: number, x1: number, line?: number, others?: Word[]) => Hint; paired: (row: number) => boolean }
const HEAD = /^(prod(uct|uction)?|date|mo|month|sale|sales|vol(ume)?|price|btu|gross|net|value|owner|your|share|decimal|interest|int|nri|type|tax(es)?|deduct(s|ions?)?|ded|amount|uom|bbl|mcf|qty|property|lease|well|code|heating|factor|revenue|payee|unit|adj(ustments?)?|name|number|quantity|period|severance|rev|disburse|disb|bbls|barrels|per|other|charges|costs|you|receive|received|paid|payment|total|gas|oil|yr|commodity|volumes|decimals|share|withheld|avg|average|cnty|county|factor|pay|sold|to|\/|&|and|or)$/i

/** Find the rows of column headings, and say what stands above each number. */
function headings(rows: Row[]): Heads {
  const is = rows.map((r) => {
    const parts = r.words.flatMap((w) => w.text.split(/[\s/|_()#.:-]+/)).filter(Boolean)
    const hits = parts.filter((p) => HEAD.test(p)).length
    return parts.length > 0 && hits / parts.length >= 0.6 && (hits >= 3 || (hits >= 1 && parts.length <= 6)) && !numbersIn([r]).some((n) => n.places > 0)
  })
  // A row of words with no amounts, standing right above the first sales, is a heading whatever it says.
  rows.forEach((r, i) => {
    if (is[i] || !rows[i + 1] || numbersIn([r]).some((n) => n.places > 0) || toMonth(r.text) || r.words.some((w) => /\d{3}|^#\d/.test(w.text))) return
    const next = rows.slice(i + 1, i + 5).find((x) => x.page === r.page && numbersIn([x]).filter((n) => n.places >= 2).length >= 4)
    if (!next) return
    const nums = numbersIn([next]).filter((n) => n.places >= 2).map((n) => n.word), c = cells(r)
    if (c.length >= 4 && nums.filter((n) => c.some((w) => Math.min(w.x1, n.x1) - Math.max(w.x0, n.x0) > 0)).length >= 0.6 * nums.length) is[i] = true
  })
  const strong = (i: number) => is[i] && rows[i]!.words.length >= 3
  const set = new Set<number>()
  rows.forEach((_, i) => { if (strong(i)) { set.add(i); for (const k of [i - 1, i - 2, i + 1, i + 2]) if (is[k] && Math.abs(rows[k]!.y0 - rows[i]!.y0) < 4.5 * (rows[i]!.y1 - rows[i]!.y0) && rows[k]!.page === rows[i]!.page) set.add(k) } })
  const blocks: number[][] = []
  for (const i of [...set].sort((a, b) => a - b)) { const b = blocks.at(-1); if (b && i - b.at(-1)! <= 2) b.push(i); else blocks.push([i]) }
  const space = usualSpace(rows)
  const above = (row: number) => blocks.filter((b) => b[0]! < row).at(-1) ?? blocks[0]
  return {
    rows: set,
    /** Two rows of headings that each name something different, such as "Well Value" over "Owner Value". */
    paired(row) {
      const block = above(row)
      if (block?.length !== 2) return false
      const [a, b] = block.map((i) => cells(rows[i]!)) as [Word[], Word[]]
      return a.filter((x) => b.some((y) => {
        if (Math.min(x.x1, y.x1) - Math.max(x.x0, y.x0) <= 0) return false
        const p = hintFor(x.text), q = hintFor(y.text)
        return !!p.role && !!q.role && (p.role !== q.role || (p.owner !== undefined && q.owner !== undefined && p.owner !== q.owner))
      })).length >= 3
    },
    at(row, x0, x1, line, others = []) {
      const block = above(row)
      if (!block) return {}
      const words = (line === undefined || block.length < 2 ? block : [block[Math.min(line, block.length - 1)]!]).flatMap((i) => rows[i]!.words)
      const over = words.filter((w) => Math.min(w.x1, x1) - Math.max(w.x0, x0) > 0.15 * Math.min(w.x1 - w.x0, x1 - x0))
      // Take the whole phrase: the number may sit under "WITHHELD" while "TAX" stands beside it.
      const phrase = new Set(over)
      for (const i of new Set(block.map((i) => i))) {
        const ws = rows[i]!.words, h = ws[0]!.y1 - ws[0]!.y0
        const joined = (a: Word, b: Word) => b.x0 - a.x1 <= space * h * 1.2
        // A word that stands over another number belongs to that number.
        const taken = (w: Word) => others.some((n) => n.x0 !== x0 && Math.min(n.x1, w.x1) - Math.max(n.x0, w.x0) > 0)
        const leads = (k: number): boolean => k + 1 < ws.length && joined(ws[k]!, ws[k + 1]!) && (taken(ws[k + 1]!) || leads(k + 1))
        for (let k = 1; k < ws.length; k++) if (!taken(ws[k]!) && !leads(k) && phrase.has(ws[k - 1]!) && joined(ws[k - 1]!, ws[k]!) && words.includes(ws[k]!)) phrase.add(ws[k]!)
        for (let k = ws.length - 1; k > 0; k--) if (!taken(ws[k - 1]!) && phrase.has(ws[k]!) && joined(ws[k - 1]!, ws[k]!) && words.includes(ws[k - 1]!)) phrase.add(ws[k - 1]!)
      }
      const text = (over.length ? words.filter((w) => phrase.has(w)) : words.filter((w) => Math.min(Math.abs(w.x1 - x1), Math.abs(w.x0 - x0)) < (w.y1 - w.y0) * 1.2)).map((w) => w.text.replace(/[|_]/g, ' ')).join(' ')
      return hintFor(text)
    },
  }
}

/** The commonest space between two words, as a share of the letter height. Typewriter fonts have wide ones. */
function usualSpace(rows: Row[]) {
  const seen = new Map<number, number>()
  for (const r of rows) r.words.slice(1).forEach((w, k) => { const g = Math.round(((w.x0 - r.words[k]!.x1) / (w.y1 - w.y0)) * 20) / 20; if (g > 0.1 && g < 1) seen.set(g, (seen.get(g) ?? 0) + 1) })
  return [...seen].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0.3
}

/** Words close together make one heading. */
const cells = (row: Row) => row.words.reduce<Word[]>((out, w) => {
  const last = out.at(-1)
  if (last && w.x0 - last.x1 < (w.y1 - w.y0) * 0.8) { last.text += ` ${w.text}`; last.x1 = w.x1 } else out.push({ ...w })
  return out
}, [])

function entry(rows: Row[], from: number, heads: Heads, prop: Property, month: string, product: Product | null, solver: Solver): SaleLine | null {
  const nums = numbersIn(rows, from)
  const text = rows[0]!.words
  const monthWord = text.find((w) => toMonth(w.text) === month)
  // Some statements print the well on one row and your share under it, with two rows of headings to match.
  const two = !!rows[1] && heads.paired(from) && !chargeRow(rows[1]) && nums.filter((n) => n.row === from + 1).length >= 4 && nums.filter((n) => n.row === from).length >= 4
  const hinted: Hinted[] = nums.filter((n) => !(n.places === 0 && n.word.x0 < (monthWord?.x0 ?? 0)) && !(n.places === 0 && productFor(n.word.text) && heads.at(n.row, n.word.x0, n.word.x1).role === undefined))
    .map((n) => {
      const row = rows[n.row - from]!, lead = n.row > from ? row.words.slice(0, row.words.findIndex((w) => toNumber(w.text)?.places)).map((w) => w.text).join(' ') : ''
      const said = hintFor(lead), over = heads.at(n.row, n.word.x0, n.word.x1, two ? n.row - from : undefined, nums.filter((m) => m.row === n.row).map((m) => m.word))
      return { ...n, hint: said.role === 'net' ? { role: 'net' as const, owner: over.owner } : over, label: labelFor(row, n.word, n.row > from) ?? over.label }
    })
  if (hinted.length < 2) return null
  const s = solver(hinted)
  if (!s || (s.ownerGross === null && s.ownerNet === null)) return null
  const all = rows.flatMap((r) => r.words)
  const { score: _, ...found } = s
  return {
    property: prop.name, propertyNo: prop.no, county: prop.county, state: prop.state, month,
    product: product ?? (all.some((w) => /^(mcf|mmbtu)$/i.test(w.text)) ? 'gas' : all.some((w) => /^bbls?$/i.test(w.text)) ? 'oil' : null) ?? (found.price !== null && found.price > 25 ? 'oil' : 'other'),
    interest: all.map((w) => interestFor(w.text)).find(Boolean) ?? '',
    ...found,
    where: { page: rows[0]!.page, x0: Math.min(...all.map((w) => w.x0)), x1: Math.max(...all.map((w) => w.x1)), y0: rows[0]!.y0, y1: rows.at(-1)!.y1 },
  }
}

/** The words that name a charge: at the start of its row, or a code beside it. */
function labelFor(row: Row, word: Word, later: boolean) {
  const first = row.words[0]!
  if (later && first !== word) {
    const lead = row.words.slice(0, row.words.findIndex((w) => toNumber(w.text))).map((w) => w.text)
    for (const t of [lead.join(' '), ...lead]) { const c = chargeFor(t); if (c) return c }
  }
  const i = row.words.indexOf(word), codeAt = (w?: Word) => (w && !toNumber(w.text) && !interestFor(w.text) ? chargeFor(w.text) : null)
  const after = codeAt(row.words[i + 1]), before = codeAt(row.words[i - 1])
  if (after && before) return row.words[i + 1]!.x0 - word.x1 < word.x0 - row.words[i - 1]!.x1 ? after : before
  return after ?? before
}

function finishStub(rows: Row[], lines: SaleLine[]): Stub {
  const text = rows.map((r) => r.text.replace(/\b((?:[A-Z] ){3,}[A-Z])\b/g, (m) => m.replace(/ /g, '')))
  const find = (re: RegExp) => { for (const t of text) { const m = re.exec(t); if (m) return m[1]!.trim() } return '' }
  const last = (r: Row) => numbersIn([r]).filter((n) => n.places === 2).at(-1)?.value
  const other: Stub['other'] = []
  let checkTotal: number | null = null
  for (const r of rows) {
    const v = last(r)
    if (v === undefined) continue
    if (/ytd|year.to.date/i.test(r.text)) continue
    if (/\b(owner check amount|check amount|net amount paid|amount paid|net check|check total|total (of |for )?(this )?check|total net|net total|payment amount|total payment|amount of (this )?check|total paid)\b/i.test(r.text)) checkTotal = v
    else if (/interest paid|withhold|backup|state income|miscellaneous|adjustment to check|prior balance/i.test(r.text) && v !== 0) other.push({ label: r.text.replace(/[-$()\d.,]+/g, ' ').replace(/\s+/g, ' ').trim(), amount: v })
  }
  const net = cents(lines.reduce((t, l) => t + (l.ownerNet ?? 0), 0))
  const extra = cents(other.reduce((t, o) => t + o.amount, 0))
  const close = (a: number, b: number) => Math.abs(a - b) <= 0.011 + 0.001 * lines.length
  if (checkTotal === null) for (const r of rows.slice(-12)) { const v = last(r); if (v !== undefined && lines.length && (close(v, net + extra) || close(v, net)) && /total|amount|net|check/i.test(r.text)) checkTotal = v }
  const checkDate = (() => { for (const t of text) { const m = /(?:check|payment|issue)\s*(?:date|dated)\s*:?\s*(.{6,20})/i.exec(t) ?? /\b(?:date|dated)\s*:?\s*(.{6,20})/i.exec(t); const d = m && toDate(m[1]!); if (d) return d } for (const t of text.slice(0, 12)) { const d = toDate(t); if (d) return d } return '' })()
  return {
    payer: text.slice(0, 10).map((t) => t.replace(/\s*(page|check|owner|statement|oil & gas statement|revenue).*$/i, '').trim()).find((t) => /\b(inc|llc|l\.l\.c|company|co|corp|corporation|oil|energy|operating|petroleum|resources|purchasing|exploration|partners|lp|l\.p)\b\.?/i.test(t) && !/^\s*(owner|property|to:|\d+ )/i.test(t) && t.length < 70) ?? '',
    ownerNo: find(/owner\s*(?:no\.?|number|#|id)?\s*(?:is)?\s*[:#]?\s*([A-Z]?[\d-]{3,}[A-Z]?)/i),
    checkNo: find(/(?:check|payment|eft|reference)\s*(?:no\.?|number|#)\s*:?\s*([A-Z]?[\d-]{3,})/i),
    checkDate, checkTotal, lines, other,
    totalAgrees: checkTotal === null || !lines.length ? null : lines.some((l) => l.ownerNet === null) ? false : close(checkTotal, net + extra) || close(checkTotal, net),
  }
}
