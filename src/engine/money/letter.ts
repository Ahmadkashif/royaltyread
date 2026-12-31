import { addDays, say, sayDay } from './month.ts'
import { askable, type Ask } from './questions.ts'
import { spanText } from './state.ts'

export const ASKS: Record<Ask, string> = {
  identity: 'the name and any identification number for each lease, property, unit or well for which payment was made',
  location: 'the county and legal location of the lease and its wells',
  field: 'the field where the wells are',
  'state-volumes': 'the total volume of oil and gas reported to the state for the months listed',
  deductions: 'a list of the amount and purpose of each deduction or adjustment that was not explained on the statement',
  'split-stream': 'whether gas was sold on a split-stream basis, and how my payment was worked out if it was',
  affiliates: 'whether any sale was made to an affiliate of the seller',
}
export type LetterInput = {
  owner: { name: string; address: string; number: string }
  payer: { name: string; address: string }
  lease: { name: string; number: string; county: string; legal: string }
  months: string[]; asks: Ask[]; date: string; note?: string
}
/** What stops this letter from being sent as it is, in words for the owner. */
export function problems(i: LetterInput) {
  const out: string[] = []
  if (!i.owner.name.trim() || !i.owner.address.trim()) out.push('Add your name and mailing address.')
  if (!i.payer.name.trim() || !i.payer.address.trim()) out.push("Add the payer's name and mailing address. It is usually on the check.")
  if (!i.asks.length) out.push('Choose at least one thing to ask for.')
  if (!i.months.length) out.push('Choose at least one month.')
  const old = i.months.filter((m) => !askable(m, i.date))
  if (old.length) out.push(`The law covers the 12 months before the request. Leave out ${old.map(say).join(', ')}.`)
  return out
}
/** A plain request under K.S.A. 55-1622. It asks, and accuses nobody. */
export function letter(i: LetterInput) {
  const months = [...new Set(i.months)].sort()
  const inARow = months.every((m, k) => k === 0 || (Number(m.slice(0, 4)) - Number(months[k - 1]!.slice(0, 4))) * 12 + Number(m.slice(5)) - Number(months[k - 1]!.slice(5)) === 1)
  return [
    i.owner.name.trim(), i.owner.address.trim(), '', sayDay(i.date), '', 'By certified mail', '', i.payer.name.trim(), i.payer.address.trim(), '',
    `Re: Request for information under K.S.A. 55-1622${i.owner.number ? `, owner number ${i.owner.number}` : ''}`, '', 'To the royalty department:', '',
    `I own a royalty interest in the lease below, and you send me the payments for it. Under K.S.A. 55-1622, please send me the information listed here.`, '',
    `Lease: ${i.lease.name}${i.lease.number ? ` (your number ${i.lease.number})` : ''}`,
    ...(i.lease.county ? [`County: ${i.lease.county}, Kansas`] : []), ...(i.lease.legal ? [`Legal location: ${i.lease.legal}`] : []),
    `Months of sale: ${inARow ? spanText(months) : months.map(say).join(', ')}`, '', 'Please send:', ...i.asks.map((a, k) => `${k + 1}. ${ASKS[a][0]!.toUpperCase()}${ASKS[a].slice(1)}.`), '',
    ...(i.note?.trim() ? [i.note.trim(), ''] : []),
    'If you do not have some of this information, please give me the name and address of the seller who does.', '',
    'The statute asks for an answer by certified mail within 60 days after you receive this request. Please write to me at the address above.', '', 'Sincerely,', '', '', '', i.owner.name.trim(),
  ].join('\n')
}
/** The day the answer is due. It counts from the day the payer received the letter, or from mailing until that is known. */
export const answerDue = (mailed: string, received?: string | null) => addDays(received || mailed, 60)
