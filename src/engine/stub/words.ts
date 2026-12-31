import type { Charge, Product } from './types.ts'
import type { Hint } from './solve.ts'

/** Codes printed on statements. The names are what an owner sees. */
const TAX: [RegExp, string][] = [
  [/^(sev|sevt?x?|severance|st|sv|pr|prod|gp|gpt|gpr|oe|oet|gross prod\w*|production)\b.*$/i, 'Severance or production tax'],
  [/^(cons|cn|conservation|reg|rg|regulatory|fe|fee|kcc|env)\b.*$/i, 'Conservation or regulatory fee'],
  [/^(adv|ad val\w*|property tax)\b.*$/i, 'Property tax'],
  [/^(tax|taxes|tx|t1|t2)$/i, 'Tax'],
]
const DEDUCTION: [RegExp, string][] = [
  [/^(gca|gcd|ga|gat|gath\w*|gg)$|^gathering/i, 'Gathering'],
  [/^(cp|cmp|comp\w*|cm)$|^compression/i, 'Compression'],
  [/^(tr|trn|trd|tra|tran\w*|trans\w*|tp|hauling|trucking)$|^transport/i, 'Transportation'],
  [/^(prd|pra|proc\w*|prc|pc)$|^processing/i, 'Processing'],
  [/^(mk|mkt|mka|mkd|mktg|market\w*)$|^marketing/i, 'Marketing'],
  [/^(trt|tga|tgd|treat\w*|deh\w*|dhy)$|^treating|^dehydration/i, 'Treating'],
  [/^(fuel|fl|fu|lfa|lfd|loss)$/i, 'Fuel or loss'],
  [/^(ded|deduct\w*|oth|otd|ota|other|misc|adm|admin\w*|post.?prod\w*|ppc)$/i, 'Other deduction'],
]
export function chargeFor(raw: string): { kind: Charge['kind']; code: string } | null {
  const s = raw.replace(/[:.*]+$/, '').replace(/^\s*(less|minus|tax|deduction|ded|charge)\s*[:-]?\s+(?=[a-z])/i, '').trim()
  if (!s || /\d/.test(s) && !/^t[12]$/i.test(s)) return null
  for (const [re, name] of DEDUCTION) if (re.test(s)) return { kind: 'deduction', code: name }
  for (const [re, name] of TAX) if (re.test(s)) return { kind: 'tax', code: name }
  return null
}

export function productFor(raw: string): Product | null {
  const s = raw.replace(/[.:,]$/, '').toLowerCase()
  if (/^(o|oil|crude|cond|condensate|c|100|101)$/.test(s)) return 'oil'
  if (/^(g|gas|rgas|residue|res|casinghead|csg|200|201|204)$/.test(s)) return 'gas'
  if (/^(l|ngl|ngls|plant|p|400|300)$/.test(s)) return 'ngl'
  return null
}

const INTEREST = /^(ri|or|orri|orr|wi|ro|npri|nm|ru|mi|roy|ovr)\d{0,2}$/i
export const interestFor = (s: string) => (INTEREST.test(s) ? s.toUpperCase() : null)

/** What the text above a column says its numbers are. */
export function hintFor(text: string): Hint {
  const s = text.toLowerCase()
  if (!s.trim()) return {}
  const owner = /owner|your|\bown\b|disb|payee|royalty/.test(s) ? true : /\b(well|lease|property|8\/8|seller|total)\b/.test(s) ? false : undefined
  const is = (role: Hint['role']): Hint => ({ role, owner })
  if (/price|\$\/|rate|per unit/.test(s)) return is('price')
  if (/btu|heat|grav/.test(s)) return is('heat')
  if (/type|code|prod(uct)?$|date|month|number|county/.test(s) && !/value|amount|vol/.test(s)) return {}
  if (/tax/.test(s) && /deduct|ded\b/.test(s)) return is('charge')
  if (/deduct|\bded|post.?prod|charges|costs|adjust/.test(s)) return is('deduct')
  // The heading may also say which tax it is, so that the owner sees its name.
  if (/tax|sever/.test(s)) { const t = chargeFor(text); return t?.kind === 'tax' ? { ...is('tax'), label: t } : is('tax') }
  if (/decimal|\bnri\b|net rev|\bint(erest)?\b|\bdoi\b|division|\bdec\b|ownership|percent/.test(s)) return is('decimal')
  if (/\bnet\b|after|receive|\bpaid\b/.test(s)) return is('net')
  if (/vol|bbl|mcf|qty|quant|units|barrels|sold/.test(s)) return is('volume')
  if (/gross|value|sales|amount|revenue|share|proceeds/.test(s)) return is('value')
  // A column headed with the name of one charge, such as "Sev" or "Gath".
  const c = chargeFor(text) ?? text.split(/[\s/]+/).map(chargeFor).find(Boolean)
  if (c) return { role: c.kind === 'tax' ? 'tax' : 'deduct', owner, label: c }
  return {}
}

/** The counties of Kansas, the state this product looks up. */
export const KANSAS = new Set('ALLEN ANDERSON ATCHISON BARBER BARTON BOURBON BROWN BUTLER CHASE CHAUTAUQUA CHEROKEE CHEYENNE CLARK CLAY CLOUD COFFEY COMANCHE COWLEY CRAWFORD DECATUR DICKINSON DONIPHAN DOUGLAS EDWARDS ELK ELLIS ELLSWORTH FINNEY FORD FRANKLIN GEARY GOVE GRAHAM GRANT GRAY GREELEY GREENWOOD HAMILTON HARPER HARVEY HASKELL HODGEMAN JACKSON JEFFERSON JEWELL JOHNSON KEARNY KINGMAN KIOWA LABETTE LANE LEAVENWORTH LINCOLN LINN LOGAN LYON MARION MARSHALL MCPHERSON MEADE MIAMI MITCHELL MONTGOMERY MORRIS MORTON NEMAHA NEOSHO NESS NORTON OSAGE OSBORNE OTTAWA PAWNEE PHILLIPS POTTAWATOMIE PRATT RAWLINS RENO REPUBLIC RICE RILEY ROOKS RUSH RUSSELL SALINE SCOTT SEDGWICK SEWARD SHAWNEE SHERIDAN SHERMAN SMITH STAFFORD STANTON STEVENS SUMNER THOMAS TREGO WABAUNSEE WALLACE WASHINGTON WICHITA WILSON WOODSON WYANDOTTE'.split(' '))

export const STATES = new Set('AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' '))
