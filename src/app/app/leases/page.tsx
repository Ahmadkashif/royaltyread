import type { Metadata } from "next";
import Link from "next/link";
import { AddState } from "@/client/add";
import { Do } from "@/client/account-forms";
import { cents } from "@/engine/money/month";
import { suggest } from "@/engine/money/state";
import { askOwner, canDelete } from "@/product/finished";
import { WHY } from "@/product/kept";
import { asStateLease, book, type StateLeaseRow, stateFigures } from "@/product/records";
import { decimal, nice, usd } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { dayOf } from "@/server/zone";

export const metadata: Metadata = { title: "Leases" };
export default async function Page() {
  const ws = await pageWorkspace(), b = book(ws), state = ws.data.list<StateLeaseRow>("state_lease", { order: "name", limit: 100_000 }), figures = stateFigures(ws), all = [...figures.values()].flat(), lines = b.checks.flatMap((c) => c.lines);
  return (
    <>
      <h1>Leases</h1>
      <div className="split side"><div>
        {b.leases.length === 0 ? <div className="sheet empty"><h2>No leases yet</h2><p>They appear here when you save your first statement.</p><p><Link className="button" href="/app/statements#add">Add a statement</Link></p></div> :
        <section className="sheet" aria-labelledby="yours"><h2 id="yours">Yours</h2><div className="scroll" tabIndex={0} role="region" aria-label="Your leases"><table className="stack"><thead><tr><th scope="col">Lease</th><th scope="col">Your decimal</th><th scope="col" className="n">Paid so far</th><th scope="col">State figures</th></tr></thead><tbody>
          {b.leases.map((l) => { const own = lines.filter((x) => x.lease === l.id), last = own.at(-1), s = l.state_lease_id ? state.find((x) => x.id === l.state_lease_id) : undefined, likely = !s && state.length > 0 && suggest({ name: l.name, county: l.county }, own, state.map(asStateLease), all).length > 0;
            return <tr key={l.id}><th scope="row"><Link href={`/app/leases/${l.id}`}>{l.name}</Link><small>{[l.county && `${l.county} County`, l.state].filter(Boolean).join(", ")}</small></th><td data-label="Your decimal">{last?.decimal == null ? "Not given" : decimal(last.decimal)}</td><td className="n" data-label="Paid so far">{usd(cents(own.reduce((t, x) => t + (x.ownerNet ?? 0), 0)))}<small>{own.length} line{own.length !== 1 && "s"}</small></td><td data-label="State figures">{s ? (s.source === "typed" ? "Typed in by you" : s.name) : likely ? <Link href={`/app/leases/${l.id}`} className="mark">Is this the one?</Link> : "None yet"}</td></tr>; })}
        </tbody></table></div></section>}
        {state.some((s) => s.source === "file") && <section className="sheet" aria-labelledby="state"><h2 id="state">From the state</h2><div className="scroll" tabIndex={0} role="region" aria-label="Leases from state files"><table className="stack"><thead><tr><th scope="col">State lease</th><th scope="col">Operator</th><th scope="col">Months</th><th scope="col"><span className="hide">Remove</span></th></tr></thead><tbody>
          {state.filter((s) => s.source === "file").map((s) => { const f = figures.get(s.id) ?? []; return <tr key={s.id}><th scope="row">{s.name}<small>{s.county && `${s.county} County, `}number {s.code}</small></th><td data-label="Operator">{s.operator}</td><td data-label="Months">{f.length ? new Set(f.map((x) => x.month)).size : "None"}<small>Added {nice(dayOf(ws, s.created_at))}</small></td><td>{canDelete(ws, s) ? <Do path={`/api/state/${s.id}`} method="DELETE" confirm={`Remove ${s.name} and its figures? You can add the file again later.`}>Remove</Do> : <small>{WHY.state} {askOwner(ws, "remove it")}</small>}</td></tr>; })}
        </tbody></table></div></section>}
      </div>
      <aside className="sheet" aria-labelledby="add"><h2 id="add">Add state figures</h2>
        <p>The Kansas Geological Survey lists what was produced from each lease, month by month. For Kansas leases:</p>
        <ol><li>Open the <a href="https://chasm.kgs.ku.edu/ords/oil.ogl5.SelectLeases" target="_blank" rel="noreferrer">survey&apos;s lease search</a>.</li><li>Find your lease by its name and county.</li><li>On its page, save the monthly production as a text file.</li><li>Add that file here.</li></ol>
        <AddState />
        <p><small>Is your lease in another state? Open the lease here and type in the volumes from that state&apos;s website.</small></p>
      </aside></div>
    </>
  );
}
