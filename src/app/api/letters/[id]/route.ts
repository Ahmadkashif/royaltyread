import { LetterChange, LetterDates, setDates, wordsOf } from "@/product/letters";
import type { LeaseRow, LetterRow, PayerRow } from "@/product/records";
import { api } from "@/server/api";
import { db } from "@/server/db";
import { Oops } from "@/server/errors";
const about = (l: LetterRow, lease?: LeaseRow) => `Letter about ${lease?.name ?? "a lease"} dated ${l.dated}`;
export const GET = api(({ ws, params }) => { const l = ws.data.get<LetterRow>("letter", params.id, "That letter"); return { letter: l, words: wordsOf(ws.data, l) }; });
/** The words of a letter, before it is mailed. */
export const PATCH = api(async ({ ws, params, body }) => {
  const l = ws.data.get<LetterRow>("letter", params.id, "That letter"), d = await body(LetterChange);
  if (l.mailed_on) throw new Oops(409, "This letter was mailed, so its words are kept. Take back the mailing date to change it.");
  db().transaction(() => {
    if (d.payerAddress !== undefined) ws.data.update<PayerRow>("payer", l.payer_id, { address: d.payerAddress });
    ws.data.update("letter", l.id, Object.fromEntries(Object.entries({ owner_name: d.ownerName, owner_address: d.ownerAddress, dated: d.dated, months: d.months, asks: d.asks, note: d.note }).filter(([, v]) => v !== undefined)));
  })();
  ws.record("letter.changed", about(l, ws.data.find<LeaseRow>("lease", l.lease_id)));
});
/** When it was mailed, received and answered. */
export const PUT = api(async ({ ws, params, body }) => {
  const l = ws.data.get<LetterRow>("letter", params.id, "That letter"), given = await body(LetterDates), was = { mailed: l.mailed_on, received: l.received_on, answered: l.answered_on };
  const is = ws.data.update<LetterRow>("letter", l.id, setDates(ws.data, l, given, new Date(Date.now() + 14 * 3600_000).toISOString().slice(0, 10)));
  ws.record(is.mailed_on && !l.mailed_on ? "letter.mailed" : !is.mailed_on && l.mailed_on ? "letter.unmailed" : is.answered_on && !l.answered_on ? "letter.answered" : "letter.dated", about(l, ws.data.find<LeaseRow>("lease", l.lease_id)), was, { mailed: is.mailed_on, received: is.received_on, answered: is.answered_on });
});
export const DELETE = api(({ ws, params }) => { const l = ws.data.remove<LetterRow>("letter", params.id, "That letter"); ws.record("letter.deleted", about(l, ws.data.find<LeaseRow>("lease", l.lease_id))); });
