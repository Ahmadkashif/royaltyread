import { afterEach, expect, test, vi } from "vitest";
import { standingOf } from "@/product/letters";
import type { LetterRow } from "@/product/records";
import { db } from "@/server/db";
import { type Person, signUp } from "./helpers";
import { letter } from "./isolation-cases";

afterEach(() => { vi.useRealTimers(); });
// It is already January 15 in Tokyo, and still January 14 in Chicago. A workspace that moves there keeps the days it saved.
const SAVED = "2027-01-15", TODAY = "2027-01-14", BEFORE = "2027-01-13";
const at = (now: string) => vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) });
const move = (p: Person, zone: string) => p.ok("PUT", "/api/workspace/zone", { zone });
const answer = async (r: Response) => [r.status, r.ok ? "" : (await r.json()).error];

const AHEAD = [400, "That date is still to come."], FINE = [200, ""];
const EARLY = { mailed: [400, "The mailing date is before the date on the letter."], received: [400, "The letter cannot arrive before it was mailed."], answered: [400, "The answer cannot come before the letter was mailed."] };
const read = (id: string) => db().prepare("select * from letter where id = ?").get(id) as LetterRow;
async function start() {
  at("2027-01-14T20:00:00Z");
  const p = await signUp(); await move(p, "Asia/Tokyo");
  const id = await letter(p, ["2026-12"]), change = (x: object) => p.ok("PATCH", `/api/letters/${id}`, x), put = async (x: object) => answer(await p.call("PUT", `/api/letters/${id}`, x));
  await change({ ownerName: "Pat Sample", ownerAddress: "12 Example Road\nGreat Bend, KS 67530", payerAddress: "100 Example Street\nWichita, KS 67202" });
  return { p, id, change, put };
}

test("after a move west, a letter can be mailed today", async () => {
  const { p, id, put } = await start(); await move(p, "America/Chicago");
  expect([await put({ mailedOn: BEFORE }), await put({ mailedOn: SAVED }), await put({ mailedOn: TODAY })]).toEqual([EARLY.mailed, AHEAD, FINE]);
  // The 60 days count from the day that was given, and the letter keeps its own date.
  expect([read(id).dated, standingOf(read(id), TODAY)]).toEqual([SAVED, { say: "waiting", due: "2027-03-15" }]);
  // Days later the form sends the same mailing day again, and it is still fine.
  at("2027-01-20T20:00:00Z");
  expect(await put({ mailedOn: TODAY, tracking: "RR 1", receivedOn: "2027-01-18", answeredOn: null, answerNote: "" })).toEqual(FINE);
  expect(read(id)).toMatchObject({ mailed_on: TODAY, tracking: "RR 1", received_on: "2027-01-18" });
});

test("after a move west, a letter that was mailed can arrive and be answered today", async () => {
  const { p, id, put } = await start(); expect(await put({ mailedOn: SAVED })).toEqual(FINE); await move(p, "America/Chicago");
  const whole = { mailedOn: SAVED, tracking: "RR 1", receivedOn: null, answeredOn: null, answerNote: "" };
  // The form sends every date each time. The mailing day is not new, so it is not checked again.
  expect(await put(whole)).toEqual(FINE);
  for (const [key, early] of [["receivedOn", EARLY.received], ["answeredOn", EARLY.answered]] as const) expect([await put({ ...whole, [key]: BEFORE }), await put({ ...whole, [key]: SAVED }), await put({ ...whole, [key]: TODAY })]).toEqual([early, AHEAD, FINE]);
  expect(read(id)).toMatchObject({ mailed_on: SAVED, received_on: null, answered_on: TODAY });
  expect(await put({ ...whole, mailedOn: "2027-01-16" })).toEqual(AHEAD);
  at("2027-01-20T20:00:00Z");
  expect(await put({ ...whole, answeredOn: TODAY, answerNote: "They called." })).toEqual(FINE);
});

test("a letter that is dated two days ahead can't be mailed today, with no move at all", async () => {
  const { change, put } = await start(); await change({ dated: "2027-01-17" });
  expect(await put({ mailedOn: SAVED })).toEqual(EARLY.mailed);
});
