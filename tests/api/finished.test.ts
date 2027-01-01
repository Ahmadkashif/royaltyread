import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { db } from "@/server/db";
import { join, type Person, signUp } from "./helpers";
import { letter, stateFile, statement, typed } from "./isolation-cases";

const team = async () => { const o = await signUp(); return { o, m: await join(o) }; };
const nameOf = (p: Person) => p.email.split("@")[0];
const day = (back: number) => new Date(Date.now() - back * 864e5).toISOString().slice(0, 10);
const logged = (p: Person, action: string) => JSON.parse((db().prepare("select before from audit where workspace_id = ? and action = ? order by id desc").get(p.ws, action) as { before: string | null }).before ?? "null");
async function refused(m: Person, url: string, why: string, todo = "delete") {
  const r = await m.call("DELETE", url);
  expect([url, r.status, (await r.json()).error]).toEqual([url, 403, expect.stringMatching(new RegExp(`^${why} Only an owner can ${todo} it\\. Ask person\\d+\\.$`))]);
}
const CHECKED = "This statement was checked\\.", MAILED = "This letter was marked as mailed\\.", PAYER = "A letter to this payer was marked as mailed\\.", LEASE = "A letter about this lease was marked as mailed\\.", MATCHED = "One of your leases was matched to this one\\.";

/** A letter that is ready to mail, two days old. */
async function ready(p: Person) {
  const id = await letter(p), url = `/api/letters/${id}`, { payer_id, lease_id } = (await p.ok("GET", url)).letter;
  await p.ok("PATCH", `/api/leases/${lease_id}`, { state: "KS", county: "Barton", legal: "NE/4 1-2-3" });
  await p.ok("PATCH", url, { ownerName: "Pat Owner", ownerAddress: "1 Road", payerAddress: "2 Road", note: "Kind words", dated: day(2) });
  return { url, payer: `/api/payers/${payer_id}`, lease: `/api/leases/${lease_id}`, id };
}
async function matched(p: Person) {
  await statement(p); await p.ok("POST", "/api/state", stateFile());
  const state = (await p.ok("GET", "/api/state")).leases[0].id as string, lease = (await p.ok("GET", "/api/leases")).leases[0].id as string;
  await p.ok("POST", `/api/leases/${lease}/match`, { stateLeaseId: state });
  return { state: `/api/state/${state}`, lease: `/api/leases/${lease}` };
}

test("a member can delete what nobody finished", async () => {
  const { m } = await team(), draft = (await m.ok("POST", "/api/statements", { typed: true })).statement.id, l = await ready(m);
  await m.ok("DELETE", `/api/statements/${draft}`); await m.ok("DELETE", l.url);
  await m.ok("DELETE", `/api/leases/${(await m.ok("POST", "/api/leases", { name: "Spare" })).lease.id}`);
  await m.ok("POST", "/api/state", stateFile()); await m.ok("DELETE", `/api/state/${(await m.ok("GET", "/api/state")).leases[0].id}`);
});
test("a checked statement can only be deleted by an owner, and the history keeps what it said", async () => {
  const { o, m } = await team(), url = `/api/statements/${await statement(m)}`;
  await refused(m, url, CHECKED); await o.ok("DELETE", url);
  expect(logged(o, "statement.deleted")).toMatchObject({ payer: "SECRET-A Oil Co", check_no: "1001", total: 95.67, checked_by: nameOf(m), lines: [{ lease: "SECRET-A", volume: 100, owner_net: 95.67 }] });
});
test("saving other figures over a checked statement keeps the earlier ones, with who and when", async () => {
  const { o, m } = await team(), id = await statement(o), url = `/api/statements/${id}`, at = db().prepare("select checked_at from statement where id = ?").get(id) as { checked_at: string };
  const leaseId = (await o.ok("GET", "/api/leases")).leases[0].id, payerId = (await o.ok("GET", "/api/payers")).payers[0].id, line = { ...typed().lines[0], leaseId };
  await m.ok("PUT", url, typed("SECRET-A", { payerId, lines: [line] }));
  expect(db().prepare("select * from checked_statement where statement_id = ?").all(id)).toEqual([]);
  await m.ok("PUT", url, typed("SECRET-A", { payerId, total: 45.67, asPrinted: true, lines: [{ ...line, volume: 50, gross: 3200, ownerGross: 50, ownerNet: 45.67 }] }));
  const kept = db().prepare("select said, checked_by, checked_at, changed_by from checked_statement where statement_id = ?").all(id) as { said: string; checked_at: string }[];
  expect(kept).toHaveLength(1); expect(kept[0]).toMatchObject({ checked_by: nameOf(m), changed_by: nameOf(m) }); expect(kept[0]!.checked_at >= at.checked_at).toBe(true);
  expect(JSON.parse(kept[0]!.said)).toMatchObject({ total: 95.67, lines: [{ volume: 100, owner_net: 95.67, charges: [{ amount: 4.33 }] }] });
});
test("a mailed letter, its payer and its lease can only be deleted by an owner, also after the date is taken back", async () => {
  const { o, m } = await team(), l = await ready(m); await m.ok("PUT", l.url, { mailedOn: day(1) });
  await refused(m, l.url, MAILED); await m.ok("PUT", l.url, { mailedOn: null });
  await refused(m, l.url, MAILED); await refused(m, l.payer, PAYER); await refused(m, l.lease, LEASE);
  await o.ok("DELETE", l.url); expect(logged(o, "letter.deleted").words).toContain("Kind words");
});
test("the words that were mailed stay when the date is taken back, and old receipts and answers stay in the history", async () => {
  const { o, m } = await team(), l = await ready(m); await m.ok("PUT", l.url, { mailedOn: day(1), tracking: "RR-1", answeredOn: day(1), answerNote: "They called" });
  await m.ok("PUT", l.url, { tracking: "RR-2", answerNote: "Nothing" }); expect(logged(o, "letter.dated")).toMatchObject({ tracking: "RR-1", note: "They called" });
  await o.ok("PUT", l.url, { mailedOn: null }); await m.ok("PATCH", l.url, { note: "Quite other words" });
  const kept = db().prepare("select body, mailed_on, tracking, answered_on, answer_note, back_by from mailed_letter where letter_id = ?").all(l.id);
  expect(kept).toEqual([{ body: expect.stringContaining("Kind words"), mailed_on: day(1), tracking: "RR-2", answered_on: day(1), answer_note: "Nothing", back_by: nameOf(o) }]);
});
test("a state lease that was matched can only be removed by an owner, also after the match is undone", async () => {
  const { o, m } = await team(), x = await matched(m); await refused(m, x.state, MATCHED, "remove");
  await m.ok("POST", `${x.lease}/match`, { stateLeaseId: null }); await refused(m, x.state, MATCHED, "remove");
  await o.ok("DELETE", x.state); expect(logged(o, "state.deleted").figures.length).toBeGreaterThan(0);
});
test("volumes that are typed over, and answers to a question, stay in the history", async () => {
  const { o, m } = await team(); await statement(o); const lease = (await o.ok("GET", "/api/leases")).leases[0].id, url = `/api/leases/${lease}/figures`;
  await m.ok("PUT", url, { figures: [{ month: "2026-08", product: "oil", volume: 900 }] }); await m.ok("PUT", url, { figures: [{ month: "2026-08", product: "oil", volume: 100 }] });
  expect(logged(o, "figures.typed")).toEqual([{ month: "2026-08", product: "oil", volume: 900 }]);
  await statement(o, typed("SECRET-A", { payerName: "", payerId: (await o.ok("GET", "/api/payers")).payers[0].id, checkDate: "2026-10-25", checkNo: "1002", total: 45.67, lines: [{ ...typed().lines[0], leaseName: "", leaseId: lease, month: "2026-09", decimal: 0.0078125, ownerGross: 50, ownerNet: 45.67 }] }));
  const q = (await m.ok("GET", "/api/questions")).questions[0]; expect(q).toBeTruthy();
  await o.ok("POST", "/api/questions", { key: q.key, status: "asked", note: "I phoned them" }); await m.ok("POST", "/api/questions", { key: q.key, status: "open" });
  expect(logged(o, "question.reopened")).toMatchObject({ status: "asked", note: "I phoned them", by: nameOf(o) });
});
test("records finished before this change get the mark too", async () => {
  const { m } = await team(), l = await ready(m), x = await matched(m), d = db(); await m.ok("PUT", l.url, { mailedOn: day(1) });
  const s = `/api/statements/${(await m.ok("GET", "/api/statements")).statements[0].id}`, free = `/api/statements/${(await m.ok("POST", "/api/statements", { typed: true })).statement.id}`;
  for (const t of ["statement_checked", "statement_added", "letter_mailed", "letter_added", "lease_matched"]) d.exec(`drop trigger ${t}`);
  d.exec("drop table checked_statement; drop table mailed_letter"); for (const t of ["statement", "letter", "state_lease", "payer", "lease"]) d.exec(`alter table ${t} drop column finished_at`);
  d.exec(readFileSync("migrations/0101_finished.sql", "utf8"));
  await refused(m, s, CHECKED); await refused(m, l.url, MAILED); await refused(m, l.payer, PAYER); await refused(m, l.lease, LEASE); await refused(m, x.state, MATCHED, "remove"); await m.ok("DELETE", free);
});
