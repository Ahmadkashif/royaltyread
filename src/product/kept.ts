import type { Scoped } from "../server/scoped.ts";
import type { LeaseRow, LetterRow, PayerRow, SaleRow, StatementRow } from "./records.ts";

/** Why only an owner can delete each of these. */
export const WHY = {
  statement: "This statement was checked.",
  letter: "This letter was marked as mailed.",
  payer: "A letter to this payer was marked as mailed.",
  lease: "A letter about this lease was marked as mailed.",
  state: "One of your leases was matched to this one.",
};

export type Said = { payer: string; check_no: string; check_date: string; total: number | null; other: { label: string; amount: number }[]; lines: (Omit<SaleRow, "id" | "statement_id" | "lease_id" | "position" | "sums" | "charges" | "place"> & { lease: string; charges: unknown })[] };
/** What a statement says now, in full, with names in place of ids. */
export function saidOf(data: Scoped, s: StatementRow): Said {
  const lines = data.list<SaleRow>("sale", { where: { statement_id: s.id }, order: "position", limit: 100_000 });
  return {
    payer: (s.payer_id && data.find<PayerRow>("payer", s.payer_id)?.name) || "", check_no: s.check_no, check_date: s.check_date, total: s.total, other: JSON.parse(s.other),
    lines: lines.map((l) => ({ lease: data.find<LeaseRow>("lease", l.lease_id)?.name ?? "", printed: l.printed, month: l.month, product: l.product, volume: l.volume, price: l.price, gross: l.gross, decimal: l.decimal, owner_gross: l.owner_gross, owner_net: l.owner_net, charges: JSON.parse(l.charges) })),
  };
}
export type CheckedRow = { id: string; statement_id: string; said: string; checked_by: string; checked_at: string; changed_by: string; created_at: string };
/** Earlier versions of a statement that somebody checked, newest first. */
export const checkedBefore = (data: Scoped, statement: string) => data.list<CheckedRow>("checked_statement", { where: { statement_id: statement }, desc: true });

export type MailedRow = Pick<LetterRow, "id" | "body" | "tracking" | "received_on" | "answered_on" | "answer_note" | "created_at"> & { letter_id: string; mailed_on: string; back_by: string };
/** The letter as it was mailed, for each time the mailing date was taken back, newest first. */
export const mailedBefore = (data: Scoped, letter: string) => data.list<MailedRow>("mailed_letter", { where: { letter_id: letter }, desc: true });
