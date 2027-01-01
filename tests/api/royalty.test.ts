import { expect, test } from "vitest";
import { changeOf } from "@/app/app/parts";
import { book } from "@/product/records";
import { db } from "@/server/db";
import { scoped } from "@/server/scoped";
import { samplePdf, sampleChecks } from "@/product/sample";
import { join, type Person, signUp, upload } from "./helpers";
import { letter, statement, stateFile, typed } from "./isolation-cases";

const sale = typed().lines[0]!;
const addSample = async (p: Person, i: number) => {
  const c = sampleChecks("2026-09")[i]!, { statement: s } = await p.ok("POST", "/api/statements", upload(`${c.checkNo}.pdf`, Buffer.from(await samplePdf(c)), "application/pdf"));
  return { id: s.id as string, truth: c, draft: (await p.ok("GET", `/api/statements/${s.id}`)).draft };
};
const send = (d: { lines: Record<string, unknown>[] }) => ({ ...d, lines: d.lines.map(({ from: _f, ...l }) => l) });

test("a statement is read, checked and saved, and the next one knows the payer, leases and charges", async () => {
  const p = await signUp(), a = await addSample(p, 0);
  expect(a.draft).toMatchObject({ total: a.truth.total, checkNo: a.truth.checkNo, checkDate: a.truth.date });
  expect(a.draft.lines.map((l: { ownerNet: number }) => l.ownerNet)).toEqual(a.truth.lines.map((l) => l.ownerNet));
  await p.ok("PUT", `/api/statements/${a.id}`, send(a.draft));
  const b = await addSample(p, 2);
  expect(b.draft.payerId).toBe((await p.ok("GET", "/api/payers")).payers[0].id);
  expect(b.draft.lines.every((l: { from: string; leaseId: string }) => l.from === "known" && l.leaseId)).toBe(true);
  await p.ok("PUT", `/api/statements/${b.id}`, send(b.draft));
  expect((await p.ok("GET", "/api/leases")).leases).toHaveLength(2);
}, 60_000);

test("the kind an owner gives a charge is remembered", async () => {
  const p = await signUp(), c = 1, a = await addSample(p, c);
  a.draft.lines[0].charges.find((x: { code: string }) => /gath/i.test(x.code)).kind = "tax";
  await p.ok("PUT", `/api/statements/${a.id}`, send(a.draft));
  const b = await addSample(p, c + 2);
  expect(b.draft.lines[0].charges.find((x: { code: string }) => /gath/i.test(x.code)).kind).toBe("tax");
}, 60_000);

test("a file or a check is not added twice by accident", async () => {
  const p = await signUp(), bytes = Buffer.from(await samplePdf(sampleChecks("2026-09")[0]!)), file = () => upload("a.pdf", bytes, "application/pdf");
  await p.ok("POST", "/api/statements", file());
  const twin = await p.post("/api/statements", file()); expect([twin.status, (await twin.json()).code]).toEqual([409, "same_file"]);
  await statement(p);
  const id = (await p.ok("POST", "/api/statements", { typed: true })).statement.id, payerId = (await p.ok("GET", "/api/payers")).payers[0].id;
  const res = await p.call("PUT", `/api/statements/${id}`, { ...typed(), payerId });
  expect([res.status, (await res.json()).code]).toEqual([409, "twice"]);
  await p.ok("PUT", `/api/statements/${id}`, { ...typed(), payerId, again: true });
}, 60_000);

test("sums that do not work out are saved only when the owner says so, and then become a question", async () => {
  const p = await signUp(), id = (await p.ok("POST", "/api/statements", { typed: true })).statement.id, off = typed("Lease", { lines: [{ ...sale, leaseName: "Lease", volume: 150 }] });
  const res = await p.call("PUT", `/api/statements/${id}`, off);
  expect([res.status, (await res.json()).code]).toEqual([409, "sums"]);
  expect((await p.ok("GET", `/api/statements/${id}`)).state).toBe("draft");
  await p.ok("PUT", `/api/statements/${id}`, { ...off, asPrinted: true });
  expect((await p.ok("GET", "/api/questions")).questions.length).toBeGreaterThan(0);
});

test("wrong dates, decimals and empty names are refused in plain words", async () => {
  const p = await signUp(), id = (await p.ok("POST", "/api/statements", { typed: true })).statement.id;
  for (const [body, words] of [[typed("A", { checkDate: "2026-02-31" }), "does not exist"], [typed("A", { lines: [{ ...sale, decimal: 1.5 }] }), "never more than 1"], [typed("A", { lines: [{ ...sale, leaseName: "" }] }), "property name"], [typed("A", { lines: [] }), "at least one sale"]] as const) {
    const res = await p.call("PUT", `/api/statements/${id}`, body); expect(res.status).toBe(400); expect((await res.json()).error).toContain(words);
  }
});

test("a state file is added, and a lease is matched only when a person says so", async () => {
  const p = await signUp(); await p.ok("POST", "/api/state", stateFile()); await p.ok("POST", "/api/state", stateFile());
  const { leases } = await p.ok("GET", "/api/state"); expect(leases).toHaveLength(4);
  const { lease } = await p.ok("POST", "/api/leases", { name: "FRIESEN A" }); expect(lease.state_lease_id).toBeNull();
  const to = leases.find((l: { name: string }) => /friesen/i.test(l.name));
  await p.ok("POST", `/api/leases/${lease.id}/match`, { stateLeaseId: to.id });
  const now = () => db().prepare("select state_lease_id, confirmed_by, county from lease where id = ?").get(lease.id);
  expect(now()).toMatchObject({ state_lease_id: to.id, confirmed_by: expect.stringContaining("person"), county: "Barton" });
  await p.ok("POST", `/api/leases/${lease.id}/match`, { stateLeaseId: null }); expect(now()).toMatchObject({ state_lease_id: null, confirmed_by: null });
  expect((await p.post("/api/state", upload("x.txt", "hello,there\n1,2\n", "text/plain"))).status).toBe(415);
  expect((await p.post("/api/state", upload("x.zip", new Uint8Array([0x50, 0x4b, 3, 4])))).status).toBe(415);
});

test("a workspace cannot match its lease to another workspace's state lease, or save onto its lease", async () => {
  const a = await signUp(), b = await signUp(); await a.ok("POST", "/api/state", stateFile());
  const theirs = (await a.ok("GET", "/api/state")).leases[0].id, { lease } = await b.ok("POST", "/api/leases", { name: "Mine" }), { lease: other } = await a.ok("POST", "/api/leases", { name: "Theirs" });
  expect((await b.post(`/api/leases/${lease.id}/match`, { stateLeaseId: theirs })).status).toBe(404);
  const id = (await b.ok("POST", "/api/statements", { typed: true })).statement.id;
  expect((await b.call("PUT", `/api/statements/${id}`, typed("x", { lines: [{ ...sale, leaseId: other.id }] }))).status).toBe(404);
  expect((await b.ok("GET", "/api/payers")).payers).toHaveLength(0);
});

test("a letter keeps its words once mailed, and mailing can be taken back", async () => {
  const p = await signUp(), month = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 7), id = await letter(p, [month]), today = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  expect((await p.call("PUT", `/api/letters/${id}`, { mailedOn: today })).ok).toBe(false);
  await p.ok("PATCH", `/api/letters/${id}`, { dated: today, ownerName: "Pat Sample", ownerAddress: "12 Example Road\nGreat Bend, KS 67530", payerAddress: "100 Example Street\nWichita, KS 67202" });
  await p.ok("PUT", `/api/letters/${id}`, { mailedOn: today });
  expect((await p.call("PATCH", `/api/letters/${id}`, { note: "changed" })).status).toBe(409);
  const file = await p.get(`/api/letters/${id}/pdf`); expect(Buffer.from(await file.arrayBuffer()).subarray(0, 5).toString()).toBe("%PDF-");
  await p.ok("PUT", `/api/letters/${id}`, { mailedOn: null }); await p.ok("PATCH", `/api/letters/${id}`, { note: "changed" });
});

test("a year's sheet has the sales, and a member can work in the same records", async () => {
  const p = await signUp(); await statement(p); const guest = await join(p);
  const csv = await (await guest.get("/api/year?y=2026")).text();
  expect(csv).toContain("SECRET-A Oil Co,SECRET-A,2026-08,oil,100,64,0.015625,100,4.33,0,95.67");
  expect((await guest.get("/api/year?y=abc")).status).toBe(400);
});

test("the plan's number of statements holds", async () => {
  const p = await signUp(), add = db().prepare("insert into statement (id, workspace_id, state, how) values (?, ?, 'draft', 'typed')");
  for (let i = 0; i < 60; i++) add.run(`s${i}-${p.ws}`, p.ws);
  expect((await p.post("/api/statements", { typed: true })).status).toBe(402);
});

test("deleting a statement removes its sales, page pictures and file", async () => {
  const p = await signUp(), a = await addSample(p, 1); await p.ok("PUT", `/api/statements/${a.id}`, send(a.draft));
  await p.ok("DELETE", `/api/statements/${a.id}`);
  const n = (t: string) => (db().prepare(`select count(*) n from ${t} where workspace_id = ?`).get(p.ws) as { n: number }).n;
  expect([n("sale"), n("file"), n("statement")]).toEqual([0, 0, 0]);
}, 60_000);

test("two checks of one payer on one day are one payment", async () => {
  const c = (checkDate: string, checkNo: string, month: string, volume: number, decimal: number) => { const gross = volume * 64, ownerGross = Math.round(gross * decimal * 100) / 100, ownerNet = Math.round((ownerGross - 4.33) * 100) / 100; return typed("Lease", { checkDate, checkNo, total: ownerNet, lines: [{ ...sale, leaseName: "Lease", month, volume, gross, decimal, ownerGross, ownerNet }] }); };
  const p = await signUp(), ids = [await statement(p, c("2026-09-25", "1000", "2026-07", 100, 0.015625))];
  const payerId = (await p.ok("GET", "/api/payers")).payers[0].id, leaseId = (await p.ok("GET", "/api/leases")).leases[0].id;
  // Ten of one day, so that chance can't put them in the order they were added.
  for (let i = 1; i < 10; i++) ids.push(await statement(p, { ...c("2026-09-25", `100${i}`, "2026-08", 100 + i, 0.02), payerId, lines: c("", "", "2026-08", 100 + i, 0.02).lines.map((l) => ({ ...l, leaseId })) } as never));
  const next = await statement(p, { ...c("2026-10-25", "2000", "2026-09", 300, 0.02), payerId, lines: c("", "", "2026-09", 300, 0.02).lines.map((l) => ({ ...l, leaseId })) } as never);
  const b = book({ id: p.ws, data: scoped(p.ws) } as never), at = (id: string) => b.checks.find((x) => x.id === id)!;
  expect(b.checks.map((x) => x.id)).toEqual([...ids, next]);
  const sum = Math.round(ids.reduce((t, id) => t + at(id).total, 0) * 100) / 100, x = changeOf(b, at(next));
  expect(x.before).toMatchObject({ total: sum }); expect(x.before!.of).toHaveLength(10); expect(x.change!.difference).toBe(Math.round((at(next).total - sum) * 100) / 100);
  for (const id of ids) expect(changeOf(b, at(id))).toMatchObject({ before: null, change: null });
  const why = (await p.ok("GET", "/api/questions")).questions.filter((q: { kind: string }) => q.kind === "decimal").map((q: { why: string }) => q.why);
  expect(why).toEqual(["It was 0.015625 for July 2026 and 0.02 for August 2026."]);
}, 60_000);
