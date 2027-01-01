import { NewLetter } from "@/product/letters";
import { type LeaseRow, letterMonths, type LetterRow, type PayerRow } from "@/product/records";
import { api } from "@/server/api";
import { today } from "@/server/zone";
export const GET = api(({ ws }) => ({ letters: ws.data.list<LetterRow>("letter", { desc: true }) }));
export const POST = api(async ({ ws, body }) => {
  const d = await body(NewLetter), day = today(ws), payer = ws.data.get<PayerRow>("payer", d.payerId, "That payer"), lease = ws.data.get<LeaseRow>("lease", d.leaseId, "That lease");
  // The last letter knows the owner's name and address.
  const last = ws.data.list<LetterRow>("letter", { desc: true, limit: 1 })[0], open = letterMonths(day);
  const l = ws.data.insert<LetterRow>("letter", { payer_id: payer.id, lease_id: lease.id, owner_name: last?.owner_name ?? "", owner_address: last?.owner_address ?? "", dated: day, months: d.months.filter((m) => open.includes(m)), asks: d.asks, question_key: d.questionKey });
  ws.record("letter.started", `${payer.name}, ${lease.name}`);
  return { letter: l, left: d.months.filter((m) => !open.includes(m)) };
});
