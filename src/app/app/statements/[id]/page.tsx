import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Do } from "@/client/account-forms";
import { Checker } from "@/client/checker";
import { PrintButton } from "@/client/print-button";
import { askOwner, canDelete } from "@/product/finished";
import { checkedBefore, type Said, WHY } from "@/product/kept";
import { asked, book, draftOf, type StatementRow, type StoredPage } from "@/product/records";
import { nice, say, sayDay, signed, usd } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { dayOf } from "@/server/zone";
import { changeOf, Lines, openOnly, Steps } from "../../parts";

export const metadata: Metadata = { title: "Statement" };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ edit?: string }> }) {
  const { id } = await params, edit = (await searchParams).edit !== undefined, ws = await pageWorkspace(), s = ws.data.find<StatementRow>("statement", id);
  if (!s) notFound();
  const b = book(ws), before = checkedBefore(ws.data, id).map((v) => ({ ...v, said: JSON.parse(v.said) as Said }));
  const drop = canDelete(ws, s) ? <Do path={`/api/statements/${id}`} method="DELETE" then="/app/statements" confirm="Delete this statement and its file? This cannot be undone.">Delete</Do> : <small>{WHY.statement} {askOwner(ws)}</small>;
  if (s.state === "draft" || edit) {
    const draft = draftOf(ws, s, b), pages = JSON.parse(s.pages) as StoredPage[], first = !draft.payerId, reading = s.how === "typed" || s.state === "checked" ? null : (JSON.parse(s.reading) as { unsure?: string[] });
    return (
      <>
        <p className="back"><Link href="/app/statements">Statements</Link></p>
        <div className="row apart"><h1>{s.how === "typed" && s.state === "draft" ? "Type in a statement" : s.state === "draft" ? "Check what we read" : `Edit the check of ${sayDay(s.check_date)}`}</h1>
          {drop}</div>
        <Checker id={s.id} draft={draft} pages={pages} how={s.how} first={first} unsure={!!reading?.unsure?.length} checked={s.state === "checked"} payers={b.payers.map((p) => ({ id: p.id, name: p.name }))} leases={b.leases.map((l) => ({ id: l.id, name: l.name, county: l.county }))} />
      </>
    );
  }
  const c = b.checks.find((x) => x.id === id)!, x = changeOf(b, c), ids = new Set(c.lines.map((l) => l.id)), qs = openOnly(asked(ws, b)).filter((q) => q.lines.some((l) => ids.has(l))), pages = (JSON.parse(s.pages) as StoredPage[]).filter((p) => p.file);
  return (
    <>
      <p className="back"><Link href="/app/statements">Statements</Link></p>
      <div className="row apart"><div><h1>{usd(c.total)} from {b.payerName.get(c.payerId)}</h1><p>Check of {sayDay(c.date)}{s.check_no && `, number ${s.check_no}`}. Checked by {s.checked_by} on {nice(dayOf(ws, s.checked_at!))}.</p></div>
        <div className="row"><Link className="button quiet" href={`/app/statements/${id}?edit`}>Edit</Link><PrintButton />{drop}</div></div>
      <section className="sheet" aria-labelledby="why"><h2 id="why">Why it changed</h2>
        {x.change && x.before ? <><p>{x.now.of.length > 1 && `${b.payerName.get(c.payerId)} sent ${x.now.of.length} checks dated ${sayDay(c.date)}, so we look at them together. They come to ${usd(x.now.total)}. `}{x.change.difference === 0 ? `${x.now.of.length > 1 ? "Together they are" : "This check is"} the same as ${x.before.of.length > 1 ? `the ${x.before.of.length} checks` : "the one"} before.` : <>{x.now.of.length > 1 ? "Together they are" : "This check is"} <b>{signed(x.change.difference).replace(/^[+-]/, "")} {x.change.difference < 0 ? "smaller" : "larger"}</b> than <Link href={`/app/statements/${x.before.of.at(-1)!.id}`}>{x.before.of.length > 1 ? `the ${x.before.of.length} checks` : "the one"} of {sayDay(x.before.date)}</Link>{x.before.of.length > 1 && " together"}. The steps below add up to that, to the cent.</>}</p><Steps change={x.change} names={b.names} before={x.before} now={x.now} /></> : <p>This is the first check from this payer. Add an earlier or later one to see what changed between them.</p>}
      </section>
      <section className="sheet" aria-labelledby="ask"><h2 id="ask">Worth asking about</h2>
        {qs.length ? <ul className="list">{qs.map((q) => <li key={q.key}><Link href="/app/questions">{q.title}</Link><small>{q.why}</small></li>)}</ul> : <p>Nothing on this check stands out.</p>}
      </section>
      <section className="sheet" aria-labelledby="lines"><h2 id="lines">Every line</h2><Lines lines={c.lines} b={b} title="Every line on this check" />
        {c.other.length > 0 && <><h3>Other amounts on the check</h3><ul>{c.other.map((o, i) => <li key={i}>{o.label}: {usd(o.amount)}</li>)}</ul></>}
      </section>
      {before.length > 0 && <section className="sheet" aria-labelledby="before"><h2 id="before">Checked before</h2>{before.map((v) => <details key={v.id}><summary>{usd(v.said.total ?? 0)} from {v.said.payer}, checked by {v.checked_by} on {nice(dayOf(ws, v.checked_at))}</summary><p>Changed by {v.changed_by} on {nice(dayOf(ws, v.created_at))}. Check of {sayDay(v.said.check_date)}{v.said.check_no && `, number ${v.said.check_no}`}.</p>
        <ul>{v.said.lines.map((l, i) => <li key={i}>{l.lease}, {say(l.month)}, {l.product}: {[l.volume !== null && `volume ${l.volume}`, l.price !== null && `price ${l.price}`, l.owner_gross !== null && `before taxes ${usd(l.owner_gross)}`, l.owner_net !== null && `paid to you ${usd(l.owner_net)}`].filter(Boolean).join(", ")}</li>)}{v.said.other.map((o, i) => <li key={`o${i}`}>{o.label}: {usd(o.amount)}</li>)}</ul></details>)}</section>}
      {(pages.length > 0 || s.file_id) && <section className="sheet noprint" aria-labelledby="page"><div className="row apart"><h2 id="page">The statement itself</h2>{s.file_id && <a className="button quiet" href={`/api/files/${s.file_id}`}>Download the file</a>}</div>
        {pages.map((p, i) => <img key={p.file} src={`/api/files/${p.file}?view`} alt={`Page ${i + 1} of the statement`} width={Math.round(p.width)} height={Math.round(p.height)} loading="lazy" className="page" />)}</section>}
    </>
  );
}
