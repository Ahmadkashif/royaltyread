import type { Charge, Product, SaleLine } from '../stub/types.ts'
/** A line the owner has checked. `lease` is the property as the app knows it, the same across checks. */
export type Paid = Omit<SaleLine, 'where' | 'propertyNo' | 'county' | 'state' | 'interest'> & { id: string; lease: string; checkId: string; checkDate: string }
export type Check = { id: string; payerId: string; date: string; total: number; other: { label: string; amount: number }[]; lines: Paid[] }
export type { Charge, Product }
export const unit = (p: Product) => (p === 'oil' ? 'barrels' : p === 'gas' ? 'mcf' : p === 'ngl' ? 'gallons' : 'units')
export const productName = (p: Product) => (p === 'oil' ? 'oil' : p === 'gas' ? 'gas' : p === 'ngl' ? 'natural gas liquids' : 'product')
