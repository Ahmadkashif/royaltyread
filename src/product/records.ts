import { randomUUID } from "node:crypto";
import { z } from "zod";
import { addMonths } from "../engine/money/month.ts";
import { type Question, questions } from "../engine/money/questions.ts";
import { alike, nameWords, NotThatFile, readStateFile, type StateFigure, type StateLease } from "../engine/money/state.ts";
import type { Check, Paid } from "../engine/money/types.ts";
import type { Page, ReadResult } from "../engine/read/pages.ts";
import { trySums } from "../engine/stub/sums.ts";
import type { Charge, Place, Product, Stub, Sums } from "../engine/stub/types.ts";
import { db } from "../server/db.ts";
import { Oops } from "../server/errors.ts";
import type { Scoped } from "../server/scoped.ts";
import type { Finished } from "./finished.ts";
import { saidOf } from "./kept.ts";

export type PayerRow = { id: string; name: string; address: string; owner_no: string; charges: string; created_at: string } & Finished;
export type LeaseRow = { id: string; name: string; number: string; county: string; state: string; legal: string; clause: string; state_lease_id: string | null; confirmed_by: string | null; confirmed_at: string | null } & Finished;
export type StateLeaseRow = { id: string; source: "file" | "typed"; code: string; name: string; api: string; field: string; operator: string; county: string; legal: string; file_name: string; created_at: string } & Finished;
export type StatementRow = { id: string; payer_id: string | null; state: "draft" | "checked"; how: "text" | "picture" | "table" | "typed"; file_id: string | null; file_name: string; check_no: string; check_date: string; total: number | null; other: string; reading: string; pages: string; checked_by: string | null; checked_at: string | null; created_at: string } & Finished;
export type SaleRow = { id: string; statement_id: string; lease_id: string; position: number; printed: string; month: string; product: Product; volume: number | null; price: number | null; gross: number | null; decimal: number | null; owner_gross: number | null; owner_net: number | null; charges: string; sums: string; place: string | null };
export type LetterRow = { id: string; payer_id: string; lease_id: string; owner_name: string; owner_address: string; dated: string; months: string; asks: string; note: string; body: string; question_key: string; mailed_on: string | null; tracking: string; received_on: string | null; answered_on: string | null; answer_note: string; created_at: string } & Finished;
export type AnswerRow = { id: string; key: string; status: "asked" | "settled"; title: string; note: string; by_name: string; updated_at: string };
export type StoredPage = Omit<Page, "picture"> & { file: string | null };

/** What the checking screen works on. Every field can be corrected. */
export type DraftCharge = Charge & { printed: string; was: Charge["kind"] };
export type DraftLine = {
  id: string; printed: string; leaseId: string; leaseName: string; number: string; county: string; state: string;
  /** Where the lease came from: remembered from an earlier statement, a likely match, or new. */
  from: "known" | "likely" | "new";
  month: string; product: Product; volume: number | null; price: number | null; gross: number | null; decimal: number | null; ownerGross: number | null; ownerNet: number | null;
  charges: DraftCharge[]; place: Place | null;
};
export type Draft = { payerId: string; payerName: string; ownerNo: string; checkNo: string; checkDate: string; total: number | null; other: { label: string; amount: number }[]; lines: DraftLine[] };
type W = { id: string; data: Scoped };
const MANY = 100_000;

export const printedKey = (name: string, no: string) => `${nameWords(name).join(" ")}|${no.trim()}`;
const tidyPayer = (s: string) => s.replace(/^\s*(payer|paid by|operator|from)\s*[:.]?\s+/i, "").trim().slice(0, 120);

/** Everything checked so far, in the shape the engine works with. */
export function book({ data }: W) {
  const payers = data.list<PayerRow>("payer", { order: "name", limit: MANY }), leases = data.list<LeaseRow>("lease", { order: "name", limit: MANY });
  const statements = data.list<StatementRow>("statement", { where: { state: "checked" }, order: "check_date", added: true, limit: MANY });
  const sales = data.list<SaleRow>("sale", { order: "position", limit: MANY }), at = new Map(statements.map((s) => [s.id, s]));
  const checks = new Map<string, Check>(statements.map((s) => [s.id, { id: s.id, payerId: s.payer_id ?? "", date: s.check_date, total: s.total ?? 0, other: JSON.parse(s.other), lines: [] }]));
  for (const s of sales) {
    const c = checks.get(s.statement_id); if (!c) continue;
    c.lines.push({ id: s.id, lease: s.lease_id, checkId: c.id, checkDate: c.date, property: s.printed, month: s.month, product: s.product, volume: s.volume, price: s.price, gross: s.gross, decimal: s.decimal, ownerGross: s.owner_gross, ownerNet: s.owner_net, charges: JSON.parse(s.charges) as Charge[], sums: JSON.parse(s.sums) as Sums } as Paid);
  }
  const names = new Map(leases.map((l) => [l.id, l.name]));
  return { payers, leases, statements, sales, checks: [...checks.values()], names, at, payerName: new Map(payers.map((p) => [p.id, p.name])) };
}
export type Book = ReturnType<typeof book>;

export function stateFigures(ws: W, only?: string): Map<string, StateFigure[]> {
  const rows = db().prepare(`select state_lease_id, month, product, volume from state_figure where workspace_id = ?${only ? " and state_lease_id = ?" : ""} order by month`).all(...[ws.id, ...(only ? [only] : [])]) as { state_lease_id: string; month: string; product: "oil" | "gas"; volume: number }[];
  const out = new Map<string, StateFigure[]>();
  for (const r of rows) (out.get(r.state_lease_id) ?? out.set(r.state_lease_id, []).get(r.state_lease_id)!).push({ leaseId: r.state_lease_id, month: r.month, product: r.product, volume: r.volume });
  return out;
}

export type Asked = Question & { payerId: string; answer: AnswerRow | null };
/** All questions, each with the payer it is for and what the owner did about it. */
export function asked(ws: W, b: Book = book(ws)): Asked[] {
  const figures = stateFigures(ws), state = new Map(b.leases.filter((l) => l.state_lease_id && l.confirmed_at).map((l) => [l.id, figures.get(l.state_lease_id!) ?? []]));
  const answers = new Map(ws.data.list<AnswerRow>("answer", { limit: MANY }).map((a) => [a.key, a]));
  const saleAt = new Map(b.checks.flatMap((c) => c.lines.map((l) => [l.id, c.payerId] as const)));
  const lastFor = new Map(b.checks.flatMap((c) => c.lines.map((l) => [l.lease, c.payerId] as const)));
  // Each payer is looked at alone, so that two buyers of one lease are never read as one series.
  const seen = new Map<string, Asked>();
  for (const p of b.payers) for (const q of questions(b.checks.filter((c) => c.payerId === p.id), b.names, new Map())) seen.set(q.key, { ...q, payerId: p.id, answer: null });
  for (const q of questions(b.checks, b.names, state)) if (["state-volume", "missing-month", "price-gap"].includes(q.kind)) seen.set(q.key, { ...q, payerId: saleAt.get(q.lines[0] ?? "") ?? lastFor.get(q.lease) ?? "", answer: null });
  // Kansas law is named only for Kansas leases.
  const away = new Set(b.leases.filter((l) => l.state !== "KS").map((l) => l.id));
  return [...seen.values()].filter((q) => !(q.kind === "late" && away.has(q.lease))).map((q) => ({ ...q, note: q.kind === "missing-item" && away.has(q.lease) ? "Many states say what must come with a payment. First see whether it was missed when the page was read." : q.note, answer: answers.get(q.key) ?? null }));
}

/** Put what was read together with what is already known about this payer. */
export function toDraft(ws: W, stub: Stub, b: Book = book(ws)): Draft {
  const name = tidyPayer(stub.payer);
  const payer = b.payers.map((p) => ({ p, like: alike(nameWords(p.name).join(" "), nameWords(name).join(" ")) + (stub.ownerNo && p.owner_no === stub.ownerNo ? 0.5 : 0) })).filter((x) => x.like >= 0.8).sort((x, y) => y.like - x.like)[0]?.p;
  const known = new Map(payer ? ws.data.list<{ printed: string; lease_id: string }>("lease_name", { where: { payer_id: payer.id }, order: "printed", limit: MANY }).map((n) => [n.printed, n.lease_id]) : []);
  const charges: Record<string, { kind: Charge["kind"]; code: string }> = payer ? JSON.parse(payer.charges) : {};
  const lines = stub.lines.map((l): DraftLine => {
    const had = known.get(printedKey(l.property, l.propertyNo)), same = !had && l.property ? b.leases.filter((x) => alike(nameWords(x.name).join(" "), nameWords(l.property).join(" ")) >= 0.9 && (!x.county || !l.county || alike(x.county.toUpperCase(), l.county.toUpperCase()) > 0.8)) : [];
    const lease = b.leases.find((x) => x.id === (had ?? (same.length === 1 ? same[0]!.id : "")));
    return {
      id: "", printed: printedKey(l.property, l.propertyNo), leaseId: lease?.id ?? "", leaseName: lease?.name ?? l.property, number: l.propertyNo, county: lease?.county ?? l.county, state: lease?.state ?? (l.state || "KS"), from: had && lease ? "known" : lease ? "likely" : "new",
      month: l.month, product: l.product, volume: l.volume, price: l.price, gross: l.gross, decimal: l.decimal, ownerGross: l.ownerGross, ownerNet: l.ownerNet,
      charges: l.charges.map((c) => { const k = charges[`${c.code}|${c.kind}`]; return { kind: k?.kind ?? c.kind, code: k?.code ?? c.code, amount: c.amount, printed: c.code, was: c.kind }; }), place: l.where,
    };
  });
  return { payerId: payer?.id ?? "", payerName: payer?.name ?? name, ownerNo: stub.ownerNo || payer?.owner_no || "", checkNo: stub.checkNo, checkDate: stub.checkDate, total: stub.checkTotal, other: stub.other, lines };
}
export function blankDraft(): Draft { return { payerId: "", payerName: "", ownerNo: "", checkNo: "", checkDate: "", total: null, other: [], lines: [] }; }

/** The draft of a new statement, or the saved figures of one that was checked before. */
export function draftOf(ws: W, s: StatementRow, b: Book = book(ws)): Draft {
  if (s.state === "draft") return s.how === "typed" ? blankDraft() : toDraft(ws, JSON.parse(s.reading) as Stub, b);
  const payer = b.payers.find((p) => p.id === s.payer_id), lease = new Map(b.leases.map((l) => [l.id, l]));
  return {
    payerId: s.payer_id ?? "", payerName: payer?.name ?? "", ownerNo: payer?.owner_no ?? "", checkNo: s.check_no, checkDate: s.check_date, total: s.total, other: JSON.parse(s.other),
    lines: b.sales.filter((x) => x.statement_id === s.id).map((x) => { const l = lease.get(x.lease_id); return { id: x.id, printed: x.printed, leaseId: x.lease_id, leaseName: l?.name ?? "", number: l?.number ?? "", county: l?.county ?? "", state: l?.state ?? "KS", from: "known" as const, month: x.month, product: x.product, volume: x.volume, price: x.price, gross: x.gross, decimal: x.decimal, ownerGross: x.owner_gross, ownerNet: x.owner_net, charges: JSON.parse(x.charges), place: x.place ? JSON.parse(x.place) : null }; }),
  };
}

const text = (max: number) => z.string().trim().max(max);
export const Month = z.string().regex(/^(19|20)\d{2}-(0[1-9]|1[0-2])$/, "Give the month as year and month, like 2026-08");
export const Day = z.string().regex(/^(19|20)\d{2}-\d{2}-\d{2}$/, "Give the full date").refine((d) => { const t = new Date(`${d}T00:00:00Z`); return !Number.isNaN(+t) && t.toISOString().startsWith(d); }, "That date does not exist");
const money = z.number().min(-1e9).max(1e9), maybe = money.nullable();
const ChargeIn = z.object({ kind: z.enum(["tax", "deduction"]), code: text(80), amount: money, printed: text(120).default(""), was: z.enum(["tax", "deduction"]).default("deduction") });
export const StatementIn = z.object({
  payerId: text(64).default(""), payerName: text(120), ownerNo: text(60).default(""), checkNo: text(60).default(""), checkDate: Day, total: money,
  other: z.array(z.object({ label: text(120), amount: money })).max(50).default([]),
  lines: z.array(z.object({
    id: text(64).default(""), printed: text(240).default(""), leaseId: text(64).default(""), leaseName: text(160), number: text(60).default(""), county: text(60).default(""), state: z.string().regex(/^[A-Z]{2}$/).default("KS"),
    month: Month, product: z.enum(["oil", "gas", "ngl", "other"]), volume: maybe, price: maybe, gross: maybe, decimal: z.number().min(0).max(1, "A decimal interest is never more than 1").nullable(), ownerGross: maybe, ownerNet: maybe,
    charges: z.array(ChargeIn).max(20), place: z.object({ page: z.number(), x0: z.number(), x1: z.number(), y0: z.number(), y1: z.number() }).nullable().default(null),
  })).min(1, "Add at least one sale").max(500),
  /** The owner saw that a sum does not work out and keeps the figures as printed. */
  asPrinted: z.boolean().default(false),
  /** The owner saw that this check was added before and wants both. */
  again: z.boolean().default(false),
});
export type StatementIn = z.infer<typeof StatementIn>;

/** Save a statement a person has checked. Everything happens or nothing does. */
export function saveStatement(ws: W & { userName: string }, id: string, d: StatementIn): { id: string; first: boolean } {
  const s = ws.data.get<StatementRow>("statement", id, "That statement");
  if (!d.payerId && !d.payerName) throw new Oops(400, "Say who sent the check.");
  const unnamed = d.lines.findIndex((l) => !l.leaseId && !l.leaseName);
  if (unnamed >= 0) throw new Oops(400, `Give line ${unnamed + 1} a property name.`);
  const sums = d.lines.map(trySums), bad = sums.flatMap((x, i) => (x.price === false || x.share === false || x.net === false ? [i + 1] : []));
  const added = Math.round((d.lines.reduce((t, l) => t + (l.ownerNet ?? 0), 0) + d.other.reduce((t, o) => t + o.amount, 0)) * 100) / 100, off = Math.abs(added - d.total) > 0.011 + 0.001 * d.lines.length;
  if ((bad.length || off) && !d.asPrinted) throw new Oops(409, [bad.length ? `The sums on line${bad.length > 1 ? "s" : ""} ${bad.slice(0, 12).join(", ")} do not work out.` : "", off ? `The lines come to $${added.toFixed(2)}, but the check is $${d.total.toFixed(2)}.` : "", "Compare them with the statement. If it is printed that way, tick the box to keep it as printed."].filter(Boolean).join(" "), "sums");
  const was = s.state === "checked" ? JSON.stringify(saidOf(ws.data, s)) : null;
  return db().transaction(() => {
    const payer = d.payerId ? ws.data.get<PayerRow>("payer", d.payerId, "That payer") : ws.data.insert<PayerRow>("payer", { name: d.payerName, owner_no: d.ownerNo });
    if (!d.again) {
      const twin = ws.data.list<StatementRow>("statement", { where: { payer_id: payer.id, check_date: d.checkDate, state: "checked" }, limit: MANY }).find((x) => x.id !== id && x.check_no === d.checkNo && Math.abs((x.total ?? 0) - d.total) < 0.005);
      if (twin) throw new Oops(409, `A check from ${payer.name} with this date and amount is already here. Adding it twice would count the money twice.`, "twice");
    }
    const old = new Set(ws.data.list<SaleRow>("sale", { where: { statement_id: id }, order: "position", limit: MANY }).map((x) => x.id));
    db().prepare("delete from sale where statement_id = ? and workspace_id = ?").run(id, ws.id);
    const made = new Map<string, string>(), words: Record<string, { kind: Charge["kind"]; code: string }> = JSON.parse(payer.charges), clash = new Map<string, string>();
    d.lines.forEach((l, position) => {
      let lease = l.leaseId ? ws.data.get<LeaseRow>("lease", l.leaseId, "That lease").id : made.get(`${nameWords(l.leaseName).join(" ")}|${l.number}`);
      if (!lease) { lease = ws.data.insert<LeaseRow>("lease", { name: l.leaseName, number: l.number, county: l.county, state: l.state }).id; made.set(`${nameWords(l.leaseName).join(" ")}|${l.number}`, lease); }
      const charges = l.charges.filter((c) => c.amount !== 0 || c.code);
      ws.data.insert("sale", { id: old.delete(l.id) ? l.id : randomUUID(), statement_id: id, lease_id: lease, position, printed: l.printed, month: l.month, product: l.product, volume: l.volume, price: l.price, gross: l.gross, decimal: l.decimal, owner_gross: l.ownerGross, owner_net: l.ownerNet, charges, sums: sums[position], place: l.place });
      if (l.printed && l.printed !== "|") db().prepare("insert into lease_name (id, workspace_id, payer_id, lease_id, printed) values (?, ?, ?, ?, ?) on conflict (payer_id, printed) do update set lease_id = excluded.lease_id").run(randomUUID(), ws.id, payer.id, lease, l.printed);
      // Two different meanings for one printed name on one page teach nothing.
      if (l.printed) for (const c of charges) { const k = `${c.printed}|${c.was}`, is = JSON.stringify({ kind: c.kind, code: c.code }); if (clash.has(k) && clash.get(k) !== is) clash.set(k, ""); else if (clash.get(k) !== "") clash.set(k, is); }
    });
    for (const [k, v] of clash) if (v) words[k] = JSON.parse(v); else delete words[k];
    ws.data.update("payer", payer.id, { charges: words, ...(d.ownerNo ? { owner_no: d.ownerNo } : {}) });
    const now = ws.data.update<StatementRow>("statement", id, { payer_id: payer.id, state: "checked", check_no: d.checkNo, check_date: d.checkDate, total: d.total, other: d.other, checked_by: ws.userName, checked_at: new Date().toISOString() });
    if (was && was !== JSON.stringify(saidOf(ws.data, now))) ws.data.insert("checked_statement", { statement_id: id, said: was, checked_by: s.checked_by ?? "", checked_at: s.checked_at ?? "", changed_by: ws.userName });
    return { id, first: s.state === "draft" };
  })();
}

/** Leases that lost their last line stay, because the owner may have written lease words on them. */
export const emptyLease = (ws: W, id: string) => (db().prepare("select count(*) n from sale where lease_id = ? and workspace_id = ?").get(id, ws.id) as { n: number }).n === 0;

/** Add a production file the owner saved. A lease that is already here gets the new figures. */
export function addStateFile(ws: W, name: string, words: string) {
  let f;
  try { f = readStateFile(words); } catch (e) { if (e instanceof NotThatFile) throw new Oops(415, e.message); throw e; }
  if (!f.leases.length) throw new Oops(415, "No lease was found in that file.");
  return db().transaction(() => {
    const had = new Map(ws.data.list<StateLeaseRow>("state_lease", { where: { source: "file" }, limit: MANY }).map((l) => [l.code, l]));
    if (had.size + f.leases.filter((l) => !had.has(l.leaseId)).length > 500) throw new Oops(409, "You already have 500 state leases. Remove some you do not need first.");
    const held = db().prepare("select volume from state_figure where state_lease_id = ? and month = ? and product = ?"), replaced: { lease: string; month: string; product: string; volume: number }[] = [];
    const put = db().prepare("insert into state_figure (id, workspace_id, state_lease_id, month, product, volume) values (?, ?, ?, ?, ?, ?) on conflict (state_lease_id, month, product) do update set volume = excluded.volume");
    const at = new Map<string, string>();
    for (const l of f.leases) {
      const row = { source: "file", code: l.leaseId, name: l.name || `Lease ${l.leaseId}`, api: l.api, field: l.field, operator: l.operator, county: l.county, legal: l.legal, file_name: name };
      at.set(l.leaseId, had.has(l.leaseId) ? ws.data.update<StateLeaseRow>("state_lease", had.get(l.leaseId)!.id, row).id : ws.data.insert<StateLeaseRow>("state_lease", row).id);
    }
    for (const x of f.figures) {
      const old = held.get(at.get(x.leaseId), x.month, x.product) as { volume: number } | undefined;
      if (old && old.volume !== x.volume) replaced.push({ lease: x.leaseId, month: x.month, product: x.product, volume: old.volume });
      put.run(randomUUID(), ws.id, at.get(x.leaseId), x.month, x.product, x.volume);
    }
    return { leases: f.leases.map((l) => ({ id: at.get(l.leaseId)!, name: l.name })), figures: f.figures.length, skipped: f.skipped, replaced };
  })();
}
export const asStateLease = (r: StateLeaseRow): StateLease => ({ leaseId: r.id, name: r.name, code: r.code, api: r.api, field: r.field, operator: r.operator, county: r.county, legal: r.legal });

export const FiguresIn = z.object({ figures: z.array(z.object({ month: Month, product: z.enum(["oil", "gas"]), volume: z.number().min(0).max(1e9).nullable() })).min(1).max(400) });
/** Figures the owner copied by hand from a state's website. */
export function typeFigures(ws: W & { userName: string }, leaseId: string, given: z.infer<typeof FiguresIn>["figures"]) {
  return db().transaction(() => {
    const lease = ws.data.get<LeaseRow>("lease", leaseId, "That lease"), now = lease.state_lease_id ? ws.data.find<StateLeaseRow>("state_lease", lease.state_lease_id) : undefined;
    const before = now?.source === "typed" ? ws.data.list<{ month: string; product: string; volume: number }>("state_figure", { where: { state_lease_id: now.id }, order: "month", limit: MANY }).map(({ month, product, volume }) => ({ month, product, volume })) : [];
    const own = now?.source === "typed" ? now : ws.data.insert<StateLeaseRow>("state_lease", { source: "typed", name: lease.name, county: lease.county });
    for (const g of given) {
      if (g.volume === null) db().prepare("delete from state_figure where workspace_id = ? and state_lease_id = ? and month = ? and product = ?").run(ws.id, own.id, g.month, g.product);
      else db().prepare("insert into state_figure (id, workspace_id, state_lease_id, month, product, volume) values (?, ?, ?, ?, ?, ?) on conflict (state_lease_id, month, product) do update set volume = excluded.volume").run(randomUUID(), ws.id, own.id, g.month, g.product, g.volume);
    }
    ws.data.update("lease", leaseId, { state_lease_id: own.id, confirmed_by: ws.userName, confirmed_at: new Date().toISOString() });
    return before;
  })();
}

/** The months a letter may ask about: the twelve before it, and those the question is about first. */
export const letterMonths = (today: string) => Array.from({ length: 13 }, (_, i) => addMonths(today.slice(0, 7), -i));
export type { ReadResult };
