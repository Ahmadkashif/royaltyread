/** Months are "2026-08". */
const parts = (m: string) => m.split('-').map(Number) as [number, number]
export const addMonths = (m: string, n: number) => { const [y, k] = parts(m), t = y * 12 + k - 1 + n; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}` }
export const between = (a: string, b: string) => { const [y, k] = parts(a), [z, l] = parts(b); return z * 12 + l - y * 12 - k }
export const lastDay = (m: string) => { const [y, k] = parts(m); return new Date(Date.UTC(y, k, 0)).toISOString().slice(0, 10) }
export const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10)
export const daysFrom = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 864e5)
const NAMES = 'January February March April May June July August September October November December'.split(' ')
export const say = (m: string) => { const [y, k] = parts(m); return `${NAMES[k - 1]} ${y}` }
export const sayDay = (d: string) => { const [y, k, n] = d.split('-').map(Number) as [number, number, number]; return `${NAMES[k - 1]} ${n}, ${y}` }
export const cents = (x: number) => Math.round(x * 100 + Math.sign(x) * 1e-7) / 100
export const usd = (x: number) => `${x < 0 ? '-' : ''}$${Math.abs(x).toFixed(2).replace(/\B(?=(\d{3})+\.)/g, ',')}`
export const count = (x: number) => String(Math.round(x * 100) / 100).replace(/\B(?=(\d{3})+(\.|$))/g, ',')
