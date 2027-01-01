import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Do } from "@/client/account-forms";
import { LeaseForm, Match, TypeFigures, Words } from "@/client/lease-forms";
import { compare, suggest } from "@/engine/money/state";
import { askOwner, canDelete } from "@/product/finished";
import { WHY } from "@/product/kept";
import { asStateLease, book, type LeaseRow, type StateLeaseRow, stateFigures } from "@/product/records";
import { decimal, nice, say, usd } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { dayOf } from "@/server/zone";
import { Beside, Lines } from "../../parts";

export const metadata: Metadata = { title: "Lease" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, ws = await pageWorkspace(), l = ws.data.find<LeaseRow>("lease", id); if (!l) notFound();
  const b = book(ws), lines = b.checks.flatMap((c) => c.lines.filter((x) => x.lease === id)), state = ws.data.list<StateLeaseRow>("state_lease", { order: "name", limit: 100_000 }), figures = stateFigures(ws), mine = state.find((s) => s.id === l.state_lease_id), files = state.filter((s) => s.source === "file");
  const offers = mine ? [] : suggest({ name: l.name, county: l.county }, lines, files.map(asStateLease), [...figures.values()].flat()), rows = mine ? compare(lines, figures.get(mine.id) ?? []) : [];
  const parts = [...new Set(lines.map((x) => x.decimal).filter((x): x is number => x !== null))], first = new Map<string, { month: string; amount: number }>();
  for (const x of lines) for (const c of x.charges) if (c.kind === "deduction") { const k = c.code || "Deduction", had = first.get(k); if (!had || x.month < had.month) first.set(k, { month: x.month, amount: c.amount }); }
  const typed = mine?.source === "typed" ? figures.get(mine.id) ?? [] : [], months = [...new Set([...lines.map((x) => `${x.month}|${x.product}`), ...typed.map((f) => `${f.month}|${f.product}`)])].filter((k) => /\|(oil|gas)$/.test(k)).sort().reverse().slice(0, 24);
  return (
    <>
      <p className="back"><Link href="/app/leases">Leases</Link></p>
      <div className="row apart"><div><h1>{l.name}</h1><p>{[l.county && `${l.county} County`, l.state].filter(Boolean).join(", ")}{l.number && `. Payer's number ${l.number}`}{l.legal && `. ${l.legal}`}</p></div>{lines.length === 0 && (canDelete(ws, l) ? <Do path={`/api/leases/${id}`} method="DELETE" then="/app/leases" confirm={`Delete ${l.name}?`}>Delete</Do> : <p><small>{WHY.lease} {askOwner(ws)}</small></p>)}</div>
      <section className="sheet" aria-labelledby="vol"><h2 id="vol">Your volumes beside the state&apos;s</h2>
        {mine ? <><p>Matched to <b>{mine.source === "typed" ? "the figures you typed in" : `${mine.name}, ${mine.county} County`}</b>{mine.operator && `, operated by ${mine.operator.replace(/\.$/, "")}`}. {l.confirmed_by} confirmed it on {nice(dayOf(ws, l.confirmed_at!))}. <Match id={id} to={null}>Undo this match</Match></p>
          {(["oil", "gas"] as const).map((p) => { const r = rows.filter((x) => x.product === p); return r.some((x) => x.paid !== null) ? <Beside key={p} rows={r} product={p} name={l.name} /> : null; })}
          <p><small>Produced is not the same as sold. Oil waits in tanks, and some gas is used on the lease. Small differences are normal. A gap that lasts for months is worth asking about.</small></p></>
        : offers.length ? <><p>Which state lease is this? Compare the name, county and volumes. We use none of them until you choose.</p><ul className="list offers">{offers.map((o) => <li key={o.lease.leaseId}><b>{o.lease.name}</b><small>{o.lease.county} County, {o.lease.operator}</small><p>{[...o.reasons, ...o.against].map((r) => (/[.]$/.test(r) ? r : `${r}.`)).join(" ")}</p><Match id={id} to={o.lease.leaseId}>This is the one</Match></li>)}</ul></>
        : <p>No state figures match this lease yet. {l.state === "KS" ? <><Link href="/app/leases">Add the lease&apos;s file from the survey</Link>, or type the volumes in below.</> : "Type in the volumes from your state's website below."}</p>}
        {!mine && files.length > 0 && <Words files={files.map((s) => ({ id: s.id, name: `${s.name}, ${s.county}` }))} id={id} />}
        <details><summary>Type in state volumes by hand</summary><TypeFigures id={id} rows={months.map((k) => { const [month, product] = k.split("|") as [string, "oil" | "gas"]; return { month, product, volume: typed.find((f) => f.month === month && f.product === product)?.volume ?? null }; })} />{mine?.source === "file" && <p><small>Saving typed volumes replaces the match above. The state file stays.</small></p>}</details>
      </section>
      <div className="split even">
        <section className="sheet" aria-labelledby="ded"><h2 id="ded">Deductions and your lease words</h2>
          {first.size ? <ul>{[...first].sort((x, y) => y[1].month.localeCompare(x[1].month)).map(([k, v]) => <li key={k}><b>{k}</b>, first seen in {say(v.month)} at {usd(v.amount)}</li>)}</ul> : <p>No deductions have been taken on this lease.</p>}
          <p>Whether a deduction is allowed depends on the words of your lease. Copy the royalty clause here so that you have both in one place. We do not judge it for you.</p>
          <LeaseForm id={id} lease={{ clause: l.clause }} part="clause" /></section>
        <section className="sheet" aria-labelledby="det"><h2 id="det">Details</h2><p>{parts.length > 1 ? `Your decimal has been ${parts.map(decimal).join(" and ")} on different statements.` : parts.length ? `Your decimal is ${decimal(parts[0]!)}.` : ""} Compare it with your division order.</p><LeaseForm id={id} lease={{ name: l.name, number: l.number, county: l.county, state: l.state, legal: l.legal }} part="details" /></section>
      </div>
      <section className="sheet" aria-labelledby="lines"><h2 id="lines">Every sale</h2>{lines.length ? <Lines lines={[...lines].reverse()} b={b} title={`Every sale from ${l.name}`} withCheck /> : <p>No sales yet.</p>}</section>
    </>
  );
}
