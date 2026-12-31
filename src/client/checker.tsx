"use client";
import { useRouter } from "next/navigation";
import { type FormEvent, useId, useMemo, useState } from "react";
import { trySums } from "@/engine/stub/sums";
import type { Draft, DraftLine, StoredPage } from "@/product/records";

type Text = { [K in "volume" | "price" | "gross" | "decimal" | "ownerGross" | "ownerNet"]: string };
type Charge = { kind: "tax" | "deduction"; code: string; amount: string; printed: string; was: "tax" | "deduction" };
type Line = Omit<DraftLine, keyof Text | "charges"> & Text & { charges: Charge[]; key: number };
type Props = { id: string; draft: Draft; pages: StoredPage[]; how: "text" | "picture" | "table" | "typed"; first: boolean; unsure: boolean; checked: boolean; payers: { id: string; name: string }[]; leases: { id: string; name: string; county: string }[] };
const show = (n: number | null) => (n === null ? "" : String(n)), usd = (n: number) => `${n < 0 ? "-" : ""}$${Math.abs(n).toFixed(2).replace(/\B(?=(\d{3})+\.)/g, ",")}`;
/** Reads what a person types: 1,234.50, $12, (3.20) and 3.20- are all numbers. NaN means it is not one. */
export const num = (s: string): number | null => { const t = s.replace(/[$,\s]/g, ""); if (!t) return null; const back = /^\((.+)\)$/.exec(t)?.[1] ?? /^(.+)-$/.exec(t)?.[1]; const n = Number(back ?? t); return back ? -n : n; };
const real = (s: string) => { const n = num(s); return n === null || Number.isNaN(n) ? null : n; };
const FIELDS: [keyof Text, string][] = [["volume", "Volume"], ["price", "Price"], ["gross", "Gross value"], ["decimal", "Your decimal"], ["ownerGross", "Your share before taxes"], ["ownerNet", "Paid to you"]];
let next = 1;
const toLine = (l: DraftLine): Line => ({ ...l, key: next++, volume: show(l.volume), price: show(l.price), gross: show(l.gross), decimal: show(l.decimal), ownerGross: show(l.ownerGross), ownerNet: show(l.ownerNet), charges: l.charges.map((c) => ({ ...c, amount: show(c.amount) })) });
const fresh = (from?: Line): Line => ({ key: next++, id: "", printed: "", leaseId: from?.leaseId ?? "", leaseName: from?.leaseName ?? "", number: from?.number ?? "", county: from?.county ?? "", state: from?.state ?? "KS", from: "new", month: from?.month ?? "", product: from?.product ?? "oil", volume: "", price: "", gross: "", decimal: from?.decimal ?? "", ownerGross: "", ownerNet: "", charges: [], place: null });
const month = (m: string) => (/^\d{4}-\d{2}$/.test(m) ? new Date(`${m}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }) : "No month");

export function Checker({ id, draft, pages, how, first, unsure, checked, payers, leases }: Props) {
  const router = useRouter(), uid = useId();
  const [head, setHead] = useState({ payerId: draft.payerId, payerName: draft.payerName, ownerNo: draft.ownerNo, checkNo: draft.checkNo, checkDate: draft.checkDate, total: show(draft.total) });
  const [lines, setLines] = useState<Line[]>(() => (draft.lines.length ? draft.lines.map(toLine) : [fresh()])), [other, setOther] = useState(() => draft.other.map((o) => ({ ...o, amount: show(o.amount) })));
  const [undo, setUndo] = useState<{ line: Line; at: number } | null>(null), [error, setError] = useState<{ text: string; code?: string } | null>(null), [busy, setBusy] = useState(false), [asPrinted, setAsPrinted] = useState(false), [again, setAgain] = useState(false), [seen, setSeen] = useState<number | null>(null);
  const sums = useMemo(() => lines.map((l) => trySums({ volume: real(l.volume), price: real(l.price), gross: real(l.gross), decimal: real(l.decimal), ownerGross: real(l.ownerGross), ownerNet: real(l.ownerNet), charges: l.charges.map((c) => ({ kind: c.kind, code: c.code, amount: real(c.amount) ?? 0 })) })), [lines]);
  const wrong = (i: number) => [sums[i]!.price === false && "volume times price is not the gross value", sums[i]!.share === false && "gross value times your decimal is not your share", sums[i]!.net === false && "your share less taxes and deductions is not what was paid"].filter(Boolean) as string[];
  const gaps = (l: Line) => [!l.leaseId && !l.leaseName.trim() && "the lease has no name", !/^\d{4}-\d{2}$/.test(l.month) && "the month is missing", l.ownerNet.trim() === "" && "the amount paid to you is missing"].filter(Boolean) as string[];
  // Figures that fit no sum are left empty by the reader. Say so, or the page would claim that every sum works out.
  const doubt = (i: number) => { const l = lines[i]!, s = sums[i]!; if (checked || how === "typed" || wrong(i).length || (s.price !== null && s.share !== null && s.net !== null)) return []; const none = FIELDS.filter(([f]) => real(l[f]) === null && (f !== "gross" || s.price === null)).map(([, n]) => n.toLowerCase()); return none.length ? [`we could not make the figures fit, so we left empty: ${none.join(", ")}. Type in what is printed, if anything`] : []; };
  const [open, setOpen] = useState<Set<number>>(() => new Set(lines.filter((l, i) => how === "typed" || wrong(i).length || gaps(l).length || doubt(i).length).map((l) => l.key)));
  const added = lines.reduce((t, l) => t + (real(l.ownerNet) ?? 0), 0) + other.reduce((t, o) => t + (real(o.amount) ?? 0), 0), total = real(head.total), off = total === null ? null : Math.round((added - total) * 100) / 100;
  const marks = lines.filter((l, i) => wrong(i).length || gaps(l).length || doubt(i).length).length, set = (key: number, d: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...d } : l)));
  const names = useMemo(() => { const m = new Map<string, { code: string; kind: Charge["kind"]; printed: string; was: Charge["kind"]; n: number }>(); for (const l of lines) for (const c of l.charges) { if (!c.printed) continue; const k = `${c.printed}|${c.was}`, x = m.get(k); if (x) x.n++; else m.set(k, { code: c.code, kind: c.kind, printed: c.printed, was: c.was, n: 1 }); } return [...m]; }, [lines]);
  const fresher = [...new Map(lines.filter((l) => l.from !== "known" && l.printed).map((l) => [l.printed, l])).values()];
  const setPrinted = (printed: string, d: Partial<Line>) => setLines((ls) => ls.map((l) => (l.printed === printed ? { ...l, ...d } : l)));
  const choose = (v: string): Partial<Line> => (v ? { leaseId: v, leaseName: leases.find((l) => l.id === v)!.name } : { leaseId: "" });

  async function save(e: FormEvent) {
    e.preventDefault(); if (busy) return;
    const bad = lines.flatMap((l, i) => [...FIELDS.filter(([f]) => Number.isNaN(num(l[f]))).map(([, n]) => `Line ${i + 1}: ${n.toLowerCase()} is not a number.`), ...l.charges.filter((c) => Number.isNaN(num(c.amount)) || num(c.amount) === null).map(() => `Line ${i + 1}: a charge has no amount.`), ...gaps(l).map((g) => `Line ${i + 1}: ${g}.`)]);
    if (total === null) bad.unshift("Give the amount of the check."); if (!head.checkDate) bad.unshift("Give the date of the check."); if (!head.payerId && !head.payerName.trim()) bad.unshift("Say who sent the check.");
    if (other.some((o) => real(o.amount) === null)) bad.push("One of the other amounts is not a number.");
    if (bad.length) { setError({ text: bad.slice(0, 4).join(" ") }); setOpen((o) => new Set([...o, ...lines.filter((l) => gaps(l).length).map((l) => l.key)])); return; }
    setBusy(true); setError(null);
    const body = { ...head, payerName: head.payerName.trim() || payers.find((p) => p.id === head.payerId)?.name || "", total, asPrinted, again, other: other.map((o) => ({ label: o.label, amount: real(o.amount)! })), lines: lines.map(({ key: _k, from: _f, ...l }) => ({ ...l, ...Object.fromEntries(FIELDS.map(([f]) => [f, num(l[f])])), charges: l.charges.map((c) => ({ ...c, amount: num(c.amount)! })) })) };
    try {
      const res = await fetch(`/api/statements/${id}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), out = await res.json().catch(() => ({}));
      if (!res.ok) { setError({ text: out.error ?? "That did not work. Please try again.", code: out.code }); setBusy(false); return; }
      router.push(`/app/statements/${id}`); router.refresh();
    } catch { setError({ text: "We could not reach the server. What you typed is still here. Try again." }); setBusy(false); }
  }
  const place = lines.find((l) => l.key === seen)?.place, shots = pages.filter((p) => p.file);
  return (
    <form onSubmit={save} className={shots.length ? "split check" : undefined} noValidate>
      {shots.length > 0 && <div className="shots">{pages.map((p, i) => p.file && <div className="shot" key={p.file}><img src={`/api/files/${p.file}?view`} alt={`Page ${i + 1} of your statement`} width={Math.round(p.width)} height={Math.round(p.height)} /><a href={`/api/files/${p.file}?view`} target="_blank" rel="noreferrer" className="larger">Open page {i + 1} larger</a>{place && place.page === i + 1 && <i style={{ left: `${(place.x0 / p.width) * 100}%`, top: `calc(${(place.y0 / p.height) * 100}% - 3px)`, width: `${((place.x1 - place.x0) / p.width) * 100}%`, height: `calc(${((place.y1 - place.y0) / p.height) * 100}% + 6px)` }} />}</div>)}<p><small>Point at a line, or open it, to see where it is on the page.</small></p></div>}
      <div>
        {!checked && how !== "typed" && <p className={marks || off || unsure ? "note look" : "note good"}>{draft.lines.length === 0 ? "We found no sales on this page. You can type them in below, or delete this and try a clearer copy." : marks ? `We read ${lines.length} lines. ${marks} need${marks === 1 ? "s" : ""} a look. They are open below.` : off ? `We read ${lines.length} lines, and the sums on each work out. They do not add up to the check, so a line may be missing.` : off === null ? `We read ${lines.length} lines. We did not find the amount of the check, so add it below.` : `We read ${lines.length} lines. Every sum works out, and they add up to the check. Look them over before you save.`}{unsure && " Some of the picture was hard to read, so compare it with care."}</p>}
        <section className="sheet" aria-labelledby={`${uid}c`}><h2 id={`${uid}c`}>The check</h2><div className="fields">
          {payers.length > 0 && <P label="Payer"><select value={head.payerId} onChange={(e) => setHead({ ...head, payerId: e.target.value })}>{payers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}<option value="">A payer not in this list</option></select></P>}
          {!head.payerId && <P label="Payer's name"><input value={head.payerName} maxLength={120} onChange={(e) => setHead({ ...head, payerName: e.target.value })} /></P>}
          <P label="Check date"><input type="date" value={head.checkDate} onChange={(e) => setHead({ ...head, checkDate: e.target.value })} /></P>
          <P label="Amount of the check"><input inputMode="decimal" value={head.total} onChange={(e) => setHead({ ...head, total: e.target.value })} /></P>
          <P label="Check number"><input value={head.checkNo} maxLength={60} onChange={(e) => setHead({ ...head, checkNo: e.target.value })} /></P>
          <P label="Your owner number"><input value={head.ownerNo} maxLength={60} onChange={(e) => setHead({ ...head, ownerNo: e.target.value })} /></P>
        </div></section>
        {fresher.length > 0 && <section className="sheet" aria-labelledby={`${uid}n`}><h2 id={`${uid}n`}>Leases we have not seen from this payer</h2><p>Compare each name with the page. We remember your answer for the next statement.</p>
          {fresher.map((l) => <div className="fields" key={l.printed}><P label={`Which lease is this?${l.number ? ` Property ${l.number}` : ""}`}><select value={l.leaseId} onChange={(e) => setPrinted(l.printed, choose(e.target.value))}><option value="">A new lease</option>{leases.map((x) => <option key={x.id} value={x.id}>{x.name}{x.county && `, ${x.county}`}</option>)}</select></P>
            {!l.leaseId && <><P label="Its name"><input value={l.leaseName} maxLength={160} onChange={(e) => setPrinted(l.printed, { leaseName: e.target.value })} /></P><P label="County"><input value={l.county} maxLength={60} onChange={(e) => setPrinted(l.printed, { county: e.target.value })} /></P><P label="State"><input value={l.state} maxLength={2} onChange={(e) => setPrinted(l.printed, { state: e.target.value.toUpperCase() })} /></P></>}</div>)}</section>}
        {first && names.length > 0 && <section className="sheet" aria-labelledby={`${uid}t`}><h2 id={`${uid}t`}>What this payer takes out</h2><p>Sums can work out even when a charge has the wrong name. Say once what each one is, and we remember it.</p>
          {names.map(([k, c]) => <fieldset className="kind" key={k}><legend>{c.printed} <small>on {c.n} line{c.n > 1 && "s"}</small></legend>{(["tax", "deduction"] as const).map((v) => <label key={v}><input type="radio" name={`${uid}${k}`} checked={c.kind === v} onChange={() => setLines((ls) => ls.map((l) => ({ ...l, charges: l.charges.map((x) => (`${x.printed}|${x.was}` === k ? { ...x, kind: v } : x)) })))} />{v === "tax" ? "A tax" : "A deduction, such as gathering"}</label>)}</fieldset>)}</section>}
        <section className="sheet" aria-labelledby={`${uid}l`}><h2 id={`${uid}l`}>Sales on it</h2>
          <ol className="edit">{lines.map((l, i) => { const w = [...gaps(l), ...wrong(i), ...doubt(i)], on = open.has(l.key), name = l.leaseId ? leases.find((x) => x.id === l.leaseId)?.name : l.leaseName; return (
            <li key={l.key} onMouseEnter={() => setSeen(l.key)} onFocus={() => setSeen(l.key)} className={w.length ? "look" : undefined}>
              <button type="button" className="line" aria-expanded={on} onClick={() => setOpen((o) => { const s = new Set(o); if (!s.delete(l.key)) s.add(l.key); return s; })}><b>{name || `Line ${i + 1}`}</b><span>{month(l.month)}, {l.product}</span><span className="n">{real(l.ownerNet) === null ? "No amount" : usd(real(l.ownerNet)!)}</span></button>
              {w.length > 0 && <p className="mark">Look here: {w.join(", and ")}.</p>}
              {on && <div className="fields">
                <P label="Lease"><select value={l.leaseId} onChange={(e) => set(l.key, choose(e.target.value))}><option value="">A new lease</option>{leases.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></P>
                {!l.leaseId && <P label="Name of the lease"><input value={l.leaseName} maxLength={160} onChange={(e) => set(l.key, { leaseName: e.target.value })} /></P>}
                <P label="Month of sale"><input type="month" placeholder="2026-08" value={l.month} onChange={(e) => set(l.key, { month: e.target.value })} /></P>
                <P label="Product"><select value={l.product} onChange={(e) => set(l.key, { product: e.target.value as Line["product"] })}><option value="oil">Oil</option><option value="gas">Gas</option><option value="ngl">Natural gas liquids</option><option value="other">Other</option></select></P>
                {FIELDS.map(([f, label]) => <P key={f} label={label}><input inputMode="decimal" value={l[f]} aria-invalid={Number.isNaN(num(l[f])) || undefined} onChange={(e) => set(l.key, { [f]: e.target.value })} /></P>)}
                <div className="across">{l.charges.map((c, k) => { const put = (d: Partial<Charge>) => set(l.key, { charges: l.charges.map((x, j) => (j === k ? { ...x, ...d } : x)) }); return <div className="fields charge-row" key={k}><P label="Taken out for"><input value={c.code} maxLength={80} onChange={(e) => put({ code: e.target.value })} /></P><P label="Kind"><select value={c.kind} onChange={(e) => put({ kind: e.target.value as Charge["kind"] })}><option value="tax">Tax</option><option value="deduction">Deduction</option></select></P><P label="Amount"><input inputMode="decimal" value={c.amount} onChange={(e) => put({ amount: e.target.value })} /></P><button type="button" className="quiet" onClick={() => set(l.key, { charges: l.charges.filter((_, j) => j !== k) })}>Remove<span className="hide"> this charge</span></button></div>; })}
                  <div className="row"><button type="button" className="quiet" onClick={() => set(l.key, { charges: [...l.charges, { kind: "tax", code: "", amount: "", printed: "", was: "tax" }] })}>Add a tax or deduction</button>{lines.length > 1 && <button type="button" className="quiet" onClick={() => { setUndo({ line: l, at: i }); setLines(lines.filter((x) => x.key !== l.key)); }}>Remove this line</button>}</div></div>
              </div>}
            </li>); })}</ol>
          <p role="status">{undo && <>Line removed. <button type="button" className="quiet" onClick={() => { setLines([...lines.slice(0, undo.at), undo.line, ...lines.slice(undo.at)]); setUndo(null); }}>Put it back</button></>}</p>
          <button type="button" className="quiet" onClick={() => { const l = fresh(lines.at(-1)); setLines([...lines, l]); setOpen(new Set([...open, l.key])); }}>Add a line</button>
          <h3>Amounts that belong to no sale</h3>
          {other.map((o, i) => { const put = (d: Partial<typeof o>) => setOther(other.map((x, j) => (j === i ? { ...x, ...d } : x))); return <div className="fields charge-row" key={i}><P label="What it is"><input value={o.label} maxLength={120} onChange={(e) => put({ label: e.target.value })} /></P><P label="Amount"><input inputMode="decimal" value={o.amount} onChange={(e) => put({ amount: e.target.value })} /></P><button type="button" className="quiet" onClick={() => setOther(other.filter((_, j) => j !== i))}>Remove<span className="hide"> this amount</span></button></div>; })}
          <button type="button" className="quiet" onClick={() => setOther([...other, { label: "", amount: "" }])}>Add interest, withholding or another amount</button>
        </section>
        <section className="sheet save" aria-label="Save"><p>The lines come to <b>{usd(added)}</b>{total !== null && <>. The check is <b>{usd(total)}</b>. {off ? `They are ${usd(Math.abs(off))} apart.` : "They agree."}</>}</p>
          <p role="alert" data-part="error">{error?.text}</p>
          {(error?.code === "sums" || asPrinted) && <label className="tick"><input type="checkbox" checked={asPrinted} onChange={(e) => setAsPrinted(e.target.checked)} />The statement is printed this way. Keep it, and ask about it.</label>}
          {(error?.code === "twice" || again) && <label className="tick"><input type="checkbox" checked={again} onChange={(e) => setAgain(e.target.checked)} />These are two different checks. Keep both.</label>}
          <button type="submit" disabled={busy}>{checked ? "Save changes" : "Save this statement"}</button></section>
      </div>
    </form>
  );
}
function P({ label, children }: { label: string; children: React.ReactNode }) { return <label className="p"><span>{label}</span>{children}</label>; }
