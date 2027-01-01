import { assertCanDelete } from "@/product/finished";
import { WHY } from "@/product/kept";
import { LetterChange, LetterDates, setDates, wordsOf } from "@/product/letters";
import type { LeaseRow, LetterRow, PayerRow } from "@/product/records";
import { api } from "@/server/api";
import { db } from "@/server/db";
import { Oops } from "@/server/errors";
import { today } from "@/server/zone";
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
  const l = ws.data.get<LetterRow>("letter", params.id, "That letter"), given = await body(LetterDates), was = { mailed: l.mailed_on, received: l.received_on, answered: l.answered_on, tracking: l.tracking, note: l.answer_note };
  const is = db().transaction(() => {
    const now = ws.data.update<LetterRow>("letter", l.id, setDates(ws.data, l, given, today(ws)));
    if (l.mailed_on && !now.mailed_on) ws.data.insert("mailed_letter", { letter_id: l.id, body: l.body, mailed_on: l.mailed_on, tracking: l.tracking, received_on: l.received_on, answered_on: l.answered_on, answer_note: l.answer_note, back_by: ws.userName });
    return now;
  })();
  ws.record(is.mailed_on && !l.mailed_on ? "letter.mailed" : !is.mailed_on && l.mailed_on ? "letter.unmailed" : is.answered_on && !l.answered_on ? "letter.answered" : "letter.dated", about(l, ws.data.find<LeaseRow>("lease", l.lease_id)), was, { mailed: is.mailed_on, received: is.received_on, answered: is.answered_on, tracking: is.tracking, note: is.answer_note });
});
export const DELETE = api(({ ws, params }) => { const l = ws.data.get<LetterRow>("letter", params.id, "That letter"); assertCanDelete(ws, l, WHY.letter); const words = wordsOf(ws.data, l); ws.data.remove("letter", l.id); ws.record("letter.deleted", about(l, ws.data.find<LeaseRow>("lease", l.lease_id)), { words, mailed: l.mailed_on, received: l.received_on, answered: l.answered_on, tracking: l.tracking, note: l.answer_note }); });
