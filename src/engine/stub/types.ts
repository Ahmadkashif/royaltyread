/** A piece of text and where it sits on the page. A photo, a PDF and a spreadsheet all become these. */
export type Word = { text: string; x0: number; x1: number; y0: number; y1: number; page: number; sure?: number }

export type Product = 'oil' | 'gas' | 'ngl' | 'other'
export type Charge = { kind: 'tax' | 'deduction'; code: string; amount: number }
export type Place = { page: number; x0: number; x1: number; y0: number; y1: number }

/** One sale: one property, one month, one product. Money and volume are signed, so a reversal is negative. */
export type SaleLine = {
  property: string
  propertyNo: string
  county: string
  state: string
  month: string
  product: Product
  interest: string
  volume: number | null
  price: number | null
  gross: number | null
  decimal: number | null
  ownerGross: number | null
  charges: Charge[]
  ownerNet: number | null
  /** Which sums were found to agree. null means a number is missing, so the sum could not be tried. */
  sums: Sums
  where: Place
}
export type Sums = { price: boolean | null; share: boolean | null; net: boolean | null }

export type Stub = {
  payer: string
  ownerNo: string
  checkNo: string
  checkDate: string
  checkTotal: number | null
  lines: SaleLine[]
  /** Interest, withholding and the like: amounts on the check that belong to no sale. */
  other: { label: string; amount: number }[]
  /** Whether the lines and other amounts add up to the check. */
  totalAgrees: boolean | null
}
