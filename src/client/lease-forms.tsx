"use client";
import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import { Field, Form } from "./form";
import { send } from "./send";

export function Match({ id, to, children }: { id: string; to: string | null; children: ReactNode }) {
  const router = useRouter(), [say, setSay] = useState(""), [busy, setBusy] = useState(false);
  return <><button type="button" className={to ? undefined : "quiet"} disabled={busy} onClick={async () => { setBusy(true); try { await send(`/api/leases/${id}/match`, { stateLeaseId: to }); router.refresh(); } catch (e) { setSay((e as Error).message); } setBusy(false); }}>{children}</button>{say && <span role="alert">{say}</span>}</>;
}
export function Words({ files, id }: { files: { id: string; name: string }[]; id: string }) {
  const router = useRouter();
  return <Form button="Use this one" className="inline" action={async (v) => { await send(`/api/leases/${id}/match`, { stateLeaseId: v.state }); router.refresh(); }}><p data-part="field"><label htmlFor="state-pick">Or choose from every state lease you added</label><select id="state-pick" name="state">{files.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></p></Form>;
}
export function LeaseForm({ id, lease, part }: { id: string; lease: Partial<Record<"name" | "number" | "county" | "state" | "legal" | "clause", string>>; part: "details" | "clause" }) {
  const router = useRouter();
  return (
    <Form button={part === "clause" ? "Save the lease words" : "Save details"} action={async (v) => { await send(`/api/leases/${id}`, v.state ? { ...v, state: v.state.toUpperCase() } : v, "PATCH"); router.refresh(); return "Saved."; }}>
      {part === "clause" ? <p data-part="field"><label htmlFor="clause">The royalty clause of your lease</label><textarea id="clause" name="clause" rows={6} maxLength={6000} defaultValue={lease.clause} /></p> : <div className="fields">
        <Field label="Name" name="name" defaultValue={lease.name} maxLength={160} /><Field label="Payer's number" name="number" defaultValue={lease.number} maxLength={60} required={false} /><Field label="County" name="county" defaultValue={lease.county} maxLength={60} required={false} /><Field label="State" name="state" defaultValue={lease.state} maxLength={2} /><Field label="Legal location" name="legal" defaultValue={lease.legal} maxLength={200} required={false} hint="For example SW/4 of Section 14, Township 18 South, Range 13 West" /></div>}
    </Form>
  );
}
type Row = { month: string; product: "oil" | "gas"; volume: number | null };
export function TypeFigures({ id, rows: first }: { id: string; rows: Row[] }) {
  const router = useRouter(), [rows, setRows] = useState(() => first.map((r) => ({ ...r, text: r.volume === null ? "" : String(r.volume) }))), [extra, setExtra] = useState({ month: "", product: "oil" as Row["product"] });
  const say = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <Form button="Save these volumes" action={async () => {
      const figures = rows.map((r) => ({ month: r.month, product: r.product, volume: r.text.trim() ? Number(r.text.replace(/,/g, "")) : null }));
      if (!figures.length) throw new Error("Add a month first.");
      const bad = figures.find((f) => Number.isNaN(f.volume)); if (bad) throw new Error(`The volume for ${say(bad.month)} is not a number.`);
      if (figures.every((f) => f.volume === null)) throw new Error("Type at least one volume.");
      await send(`/api/leases/${id}/figures`, { figures }, "PUT"); router.refresh(); return "Saved.";
    }}>
      <p>Oil in barrels, gas in mcf, for the whole lease. Leave a month empty if the state has no figure.</p>
      <div className="fields">{rows.map((r, i) => <label className="p" key={`${r.month}${r.product}`}><span>{say(r.month)}, {r.product}</span><input inputMode="decimal" value={r.text} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} /></label>)}</div>
      <div className="fields charge-row"><label className="p"><span>Another month</span><input type="month" placeholder="2026-08" value={extra.month} onChange={(e) => setExtra({ ...extra, month: e.target.value })} /></label><label className="p"><span>Product</span><select value={extra.product} onChange={(e) => setExtra({ ...extra, product: e.target.value as Row["product"] })}><option value="oil">Oil</option><option value="gas">Gas</option></select></label>
        <button type="button" className="quiet" disabled={!/^\d{4}-(0[1-9]|1[0-2])$/.test(extra.month) || rows.some((r) => r.month === extra.month && r.product === extra.product)} onClick={() => setRows([{ ...extra, volume: null, text: "" }, ...rows])}>Add this month</button></div>
    </Form>
  );
}
