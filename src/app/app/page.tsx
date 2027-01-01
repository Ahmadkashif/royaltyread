import type { Metadata } from "next";
import Link from "next/link";
import { suggest } from "@/engine/money/state";
import { asked, asStateLease, book, type LetterRow, type StatementRow, type StateLeaseRow, stateFigures } from "@/product/records";
import { standingOf } from "@/product/letters";
import { nice, sayDay, signed, usd } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { today } from "@/server/zone";
import { AddStatement } from "@/client/add";
import { changeOf, Checks, openOnly, Steps } from "./parts";

export const metadata: Metadata = { title: "Overview" };
export default async function Page() {
  const ws = await pageWorkspace(), b = book(ws), drafts = ws.data.list<StatementRow>("statement", { where: { state: "draft" }, desc: true });
  if (!b.checks.length && !drafts.length) return (
    <><h1>Add your first statement</h1><div className="split even"><section className="sheet" aria-label="Add a statement"><AddStatement /></section>
      <div><h2>What happens next</h2><ol><li>We read the months, volumes, prices and charges from the page.</li><li>You look over what we read. We mark any line whose sums do not work out.</li><li>With two checks from one payer, you see why the second one differs, to the cent.</li><li>Add your lease&apos;s production file from the state, and we put it beside what you were paid on.</li></ol></div></div></>
  );
  const qs = openOnly(asked(ws, b)), letters = ws.data.list<LetterRow>("letter").map((l) => ({ l, s: standingOf(l, today(ws)) })), late = letters.filter((x) => x.s.say === "late"), waiting = letters.filter((x) => x.s.say === "waiting");
  const state = ws.data.list<StateLeaseRow>("state_lease", { limit: 100_000 }), figures = [...stateFigures(ws).values()].flat(), open = b.leases.filter((l) => !l.confirmed_at && state.length && suggest({ name: l.name, county: l.county }, b.checks.flatMap((c) => c.lines.filter((x) => x.lease === l.id)), state.map(asStateLease), figures).length);
  const last = b.payers.map((p) => ({ p, own: b.checks.filter((c) => c.payerId === p.id) })).filter((x) => x.own.length).sort((x, y) => y.own.at(-1)!.date.localeCompare(x.own.at(-1)!.date));
  const todo = drafts.length + open.length + late.length + waiting.length + qs.length;
  return (
    <>
      <div className="row apart"><h1>Overview</h1><Link className="button" href="/app/statements#add">Add a statement</Link></div>
      <section aria-labelledby="todo" className="sheet"><h2 id="todo">Waiting for you</h2>
        {todo === 0 ? <p>Nothing. Add the next statement when it comes.</p> : <ul className="list">
          {drafts.map((s) => <li key={s.id} className="look"><Link href={`/app/statements/${s.id}`}>Check what we read from {s.file_name}</Link></li>)}
          {late.map(({ l, s }) => <li key={l.id} className="look"><Link href={`/app/letters/${l.id}`}>{b.payerName.get(l.payer_id)} has not answered your letter about {b.names.get(l.lease_id)}</Link>. The answer was due {nice(s.due!)}.</li>)}
          {open.map((l) => <li key={l.id} className="look"><Link href={`/app/leases/${l.id}`}>Say which state lease {l.name} is</Link>. We have a likely match.</li>)}
          {qs.length > 0 && <li><Link href="/app/questions">{qs.length === 1 ? "One question" : `${qs.length} questions`} worth asking about</Link>: {qs.slice(0, 2).map((q) => q.title).join(". ")}{qs.length > 2 ? ", and more" : ""}.</li>}
          {waiting.map(({ l, s }) => <li key={l.id}><Link href={`/app/letters/${l.id}`}>Letter to {b.payerName.get(l.payer_id)}</Link>. The answer is due by {nice(s.due!)}.</li>)}
        </ul>}
      </section>
      {last.map(({ p, own }) => { const c = own.at(-1)!, x = changeOf(b, c); return (
        <section className="sheet" key={p.id} aria-labelledby={`p-${p.id}`}>
          <div className="row apart"><h2 id={`p-${p.id}`}>{p.name}</h2><Link className="button quiet" href={`/app/statements/${c.id}`}>Open this check</Link></div>
          <div className="split payer"><div><p className="big">{usd(x.now.total)}</p><p>{sayDay(c.date)}{x.now.of.length > 1 && `, ${x.now.of.length} checks together`}{x.change && <>. {x.change.difference === 0 ? "The same as the check before." : <>That is <b>{signed(x.change.difference).replace(/^[+-]/, "")} {x.change.difference < 0 ? "less" : "more"}</b> than the check before.</>}</>}</p><Checks checks={own} name={p.name} /></div>
          <div>{x.change && x.before ? <Steps change={x.change} names={b.names} before={x.before} now={x.now} limit={4} /> : <p>Add another check from this payer to see what changed.</p>}</div></div>
        </section>); })}
    </>
  );
}
