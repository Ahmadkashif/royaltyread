"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Form } from "./form";
import { send } from "./send";

export function Answer({ q, status, title }: { q: string; status: "open" | "asked" | "settled"; title: string }) {
  const router = useRouter(), [say, setSay] = useState(""), [on, setOn] = useState(false);
  const go = async (to: string, note = "") => { await send("/api/questions", { key: q, status: to, note }); setOn(false); router.refresh(); };
  const tap = (to: string) => async () => { try { setSay(""); await go(to); } catch (e) { setSay((e as Error).message); } };
  return (
    <>
      {status === "open" && <button type="button" className="quiet" onClick={tap("asked")}>Mark as asked<span className="hide">: {title}</span></button>}
      {status !== "settled" && <button type="button" className="quiet" aria-expanded={on} onClick={() => setOn(!on)}>Settle it<span className="hide">: {title}</span></button>}
      {status !== "open" && <button type="button" className="quiet" onClick={tap("open")}>Open it again<span className="hide">: {title}</span></button>}
      {say && <p role="alert">{say}</p>}
      {on && <Form button="Settle" className="settle" action={async (v) => go("settled", v.note)}><p data-part="field"><label>How was it settled?<textarea name="note" rows={2} maxLength={1000} placeholder="For example: they explained the meter was read again." /></label></p></Form>}
    </>
  );
}
export function StartLetter({ payerId, leaseId, months, asks, questionKey, children = "Write a letter" }: { payerId: string; leaseId: string; months: string[]; asks: string[]; questionKey: string; children?: string }) {
  const router = useRouter(), [say, setSay] = useState(""), [busy, setBusy] = useState(false);
  return <><button type="button" disabled={busy} onClick={async () => { setBusy(true); try { router.push(`/app/letters/${(await send<{ letter: { id: string } }>("/api/letters", { payerId, leaseId, months: months.slice(0, 13), asks, questionKey })).letter.id}`); } catch (e) { setSay((e as Error).message); setBusy(false); } }}>{children}</button>{say && <p role="alert">{say}</p>}</>;
}
export function NewLetterForm({ pairs }: { pairs: { payerId: string; leaseId: string; label: string }[] }) {
  const router = useRouter();
  return <Form button="Start this letter" action={async (v) => { const p = pairs[Number(v.pair)]!; router.push(`/app/letters/${(await send<{ letter: { id: string } }>("/api/letters", { payerId: p.payerId, leaseId: p.leaseId })).letter.id}`); }}><p data-part="field"><label htmlFor="pair">Which lease is it about?</label><select id="pair" name="pair">{pairs.map((p, i) => <option key={p.label} value={i}>{p.label}</option>)}</select></p></Form>;
}
