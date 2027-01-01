import { addDays } from "../engine/money/month.ts";
import type { Ask } from "../engine/money/questions.ts";
import { record } from "../server/audit.ts";
import { db } from "../server/db.ts";
import type { Scoped } from "../server/scoped.ts";
import { today } from "../server/zone.ts";
import { setDates } from "./letters.ts";
import { addStatement } from "./reading.ts";
import { addStateFile, asked, draftOf, type LeaseRow, type LetterRow, type PayerRow, printedKey, saveStatement, type StatementIn, type StatementRow, type StateLeaseRow } from "./records.ts";
import { ADDRESS, GAS, OIL, type SampleCheck, sampleChecks, sampleMonth, samplePdf, sampleStateFile, sampleTitle } from "./sample.ts";

const typed = (c: SampleCheck, payerId: string, leases: Map<string, string>): StatementIn => ({
  payerId, payerName: c.payer, ownerNo: c.ownerNo, checkNo: c.checkNo, checkDate: c.date, total: c.total, other: [], asPrinted: false, again: false,
  lines: c.lines.map((l) => ({ id: "", printed: printedKey(l.lease, l.no), leaseId: leases.get(l.lease) ?? "", leaseName: l.lease, number: l.no, county: l.county, state: "KS", month: l.month, product: l.product, volume: l.volume, price: l.price, gross: l.gross, decimal: l.decimal, ownerGross: l.ownerGross, ownerNet: l.ownerNet, charges: l.charges.map((x) => ({ ...x, printed: x.code, was: x.kind })), place: null })),
});

/** Fills a sample workspace. Used by "try it with sample data" and by `npm run seed`. Every name in it is made up. */
export async function seedSample({ id, data }: { id: string; data: Scoped }) {
  const ws = { id, data, userId: null, userName: "Sample owner" }, who = { workspaceId: id, userId: null, userName: ws.userName }, day = today({ id });
  const checks = sampleChecks(sampleMonth(day)), newest = checks.at(-2)!, printed = checks.at(-1)!, payers = new Map<string, string>(), leases = new Map<string, string>();
  db().transaction(() => {
    for (const c of checks.slice(0, -2)) {
      const s = data.insert<StatementRow>("statement", { state: "draft", how: "typed", file_name: "Typed in" });
      saveStatement(ws, s.id, typed(c, payers.get(c.payer) ?? "", leases));
      for (const p of data.list<PayerRow>("payer")) payers.set(p.name, p.id);
      for (const l of data.list<LeaseRow>("lease")) leases.set(l.name, l.id);
    }
    for (const [name, p] of payers) data.update("payer", p, { address: ADDRESS[name]! });
    record(who, "statement.checked", `${checks.length - 2} earlier checks`);
    addStateFile(ws, "made-up production file.txt", sampleStateFile(checks)); record(who, "state.added", "made-up production file.txt");
    const state = data.list<StateLeaseRow>("state_lease"), join = (mine: string, theirs: string) => { const s = state.find((x) => x.name === theirs)!; data.update("lease", leases.get(mine)!, { state_lease_id: s.id, confirmed_by: ws.userName, confirmed_at: new Date().toISOString() }); record(who, "match.confirmed", mine, undefined, s.name); };
    join("FRIESEN A", "Friesen 'A'"); join("HOFFMAN 2-14", "HOFFMAN 2-14");
    data.update("lease", leases.get("UNRUH UNIT 1")!, { clause: "Lessee shall pay the royalty on the gross proceeds at the point of sale, free of all costs of gathering, compression, treating and marketing. (Made-up lease words for this sample.)" });
  })();
  // The newest gas check was read from its page and checked. The newest oil check is waiting for the owner.
  const read = await addStatement(ws, { name: sampleTitle(printed), bytes: await samplePdf(printed) }), d = draftOf(ws, read);
  saveStatement(ws, read.id, { ...d, total: d.total!, asPrinted: false, again: false }); record(who, "statement.checked", `${printed.payer} ${printed.date}`);
  await addStatement(ws, { name: sampleTitle(newest), bytes: await samplePdf(newest) }); record(who, "statement.added", sampleTitle(newest));

  const qs = asked(ws), charge = qs.find((q) => q.kind === "new-deduction" && q.lease === leases.get("UNRUH UNIT 1")), owner = { owner_name: "Pat Sample", owner_address: "12 Example Road\nGreat Bend, KS 67530" };
  const write = (payer: string, lease: string, dated: string, months: string[], asks: Ask[], key: string) => data.insert<LetterRow>("letter", { ...owner, payer_id: payers.get(payer)!, lease_id: leases.get(lease)!, dated, months, asks, question_key: key });
  const old = addDays(day, -131), a = write(OIL, "FRIESEN A", old, [checks.at(-14)!.lines[0]!.month], ["deductions", "identity"], "");
  data.update("letter", a.id, { ...setDates(data, a, { mailedOn: old, tracking: "Made-up receipt 0001", receivedOn: addDays(old, 4), answeredOn: addDays(old, 47), answerNote: "They explained that a meter was read again, and sent both tickets." }, day) }); record(who, "letter.answered", "Letter about FRIESEN A");
  if (charge) {
    const sent = addDays(day, -19), b = write(GAS, "UNRUH UNIT 1", sent, charge.months, ["deductions", "split-stream"], charge.key);
    data.update("letter", b.id, { ...setDates(data, b, { mailedOn: sent, tracking: "Made-up receipt 0002", receivedOn: addDays(sent, 3) }, day) }); record(who, "letter.mailed", "Letter about UNRUH UNIT 1");
    data.insert("answer", { key: charge.key, status: "asked", title: charge.title, note: "Letter mailed.", by_name: ws.userName }); record(who, "question.asked", charge.title);
  }
}
