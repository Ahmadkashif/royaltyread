import { z } from "zod";
import { addDays } from "../engine/money/month.ts";
import { answerDue, ASKS, letter, type LetterInput, problems } from "../engine/money/letter.ts";
import type { Ask } from "../engine/money/questions.ts";
import type { Scoped } from "../server/scoped.ts";
import { Oops } from "../server/errors.ts";
import { Day, type LeaseRow, type LetterRow, Month, type PayerRow } from "./records.ts";

const asks = Object.keys(ASKS) as [Ask, ...Ask[]], words = (max: number) => z.string().trim().max(max);
export const NewLetter = z.object({ payerId: words(64), leaseId: words(64), months: z.array(Month).max(13).default([]), asks: z.array(z.enum(asks)).max(7).default([]), questionKey: words(300).default("") });
export const LetterChange = z.object({ ownerName: words(120), ownerAddress: words(400), payerAddress: words(400), dated: Day, months: z.array(Month).max(13), asks: z.array(z.enum(asks)).max(7), note: words(1500) }).partial();
export const LetterDates = z.object({ mailedOn: Day.nullable(), tracking: words(60), receivedOn: Day.nullable(), answeredOn: Day.nullable(), answerNote: words(2000) }).partial();

export function input(data: Scoped, l: LetterRow): LetterInput & { state: string } {
  const p = data.get<PayerRow>("payer", l.payer_id, "That payer"), lease = data.get<LeaseRow>("lease", l.lease_id, "That lease");
  return { owner: { name: l.owner_name, address: l.owner_address, number: p.owner_no }, payer: { name: p.name, address: p.address }, lease: { name: lease.name, number: lease.number, county: lease.county, legal: lease.legal }, months: JSON.parse(l.months), asks: JSON.parse(l.asks), date: l.dated, note: l.note, state: lease.state };
}
export const wordsOf = (data: Scoped, l: LetterRow) => l.body || letter(input(data, l));
export function stops(data: Scoped, l: LetterRow): string[] {
  const i = input(data, l), out = problems(i);
  if (i.state !== "KS") out.unshift("This letter rests on a Kansas law. This lease is marked as being in another state.");
  return out;
}
/** Check that the dates run in order, and keep the words from the day it was mailed. A date that stays as it was is not checked again: after a move to a zone further west it can still be to come. */
export function setDates(data: Scoped, l: LetterRow, d: z.infer<typeof LetterDates>, today: string): Partial<LetterRow> {
  const was = { mailed: l.mailed_on, received: l.received_on, answered: l.answered_on };
  const now = { mailed: d.mailedOn === undefined ? l.mailed_on : d.mailedOn, received: d.receivedOn === undefined ? l.received_on : d.receivedOn, answered: d.answeredOn === undefined ? l.answered_on : d.answeredOn };
  const moved = (k: keyof typeof now) => now[k] !== was[k];
  // After a move to a zone further west, the day before it can be tomorrow here. Today is then taken. Further ahead it was typed in, and the order holds.
  const early = (k: keyof typeof now, first: string) => now[k]! < first && !(now[k] === today && first <= addDays(today, 1));
  for (const k of ["mailed", "received", "answered"] as const) if (now[k] && moved(k) && now[k] > today) throw new Oops(400, "That date is still to come.");
  if (now.mailed) { const p = l.mailed_on ? [] : stops(data, { ...l }); if (p.length) throw new Oops(409, `Not ready to mail. ${p.join(" ")}`); if (moved("mailed") && early("mailed", l.dated)) throw new Oops(400, "The mailing date is before the date on the letter."); }
  if (!now.mailed) { now.received = null; now.answered = null; }
  if (now.received && (moved("received") || moved("mailed")) && early("received", now.mailed!)) throw new Oops(400, "The letter cannot arrive before it was mailed.");
  if (now.answered && (moved("answered") || moved("mailed")) && early("answered", now.mailed!)) throw new Oops(400, "The answer cannot come before the letter was mailed.");
  return { mailed_on: now.mailed, received_on: now.received, answered_on: now.answered, body: now.mailed ? wordsOf(data, l) : "", ...(d.tracking === undefined ? {} : { tracking: d.tracking }), ...(d.answerNote === undefined ? {} : { answer_note: d.answerNote }) };
}
export type Standing = { say: "draft" | "waiting" | "late" | "answered"; due: string | null };
export function standingOf(l: LetterRow, today: string): Standing {
  if (!l.mailed_on) return { say: "draft", due: null };
  const due = answerDue(l.mailed_on, l.received_on);
  return { say: l.answered_on ? "answered" : due < today ? "late" : "waiting", due };
}
