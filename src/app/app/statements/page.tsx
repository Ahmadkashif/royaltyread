import type { Metadata } from "next";
import Link from "next/link";
import { AddStatement } from "@/client/add";
import { asked, book, type StatementRow } from "@/product/records";
import { nice, signed, usd } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { dayOf } from "@/server/zone";
import { changeOf, openOnly } from "../parts";

export const metadata: Metadata = { title: "Statements" };
const HOW = { text: "Read from a PDF", picture: "Read from a picture", table: "Read from a spreadsheet", typed: "Typed in" };
export default async function Page() {
  const ws = await pageWorkspace(), b = book(ws), drafts = ws.data.list<StatementRow>("statement", { where: { state: "draft" }, desc: true });
  const per = new Map<string, number>(), at = new Map(b.checks.flatMap((c) => c.lines.map((l) => [l.id, c.id] as const)));
  for (const q of openOnly(asked(ws, b))) for (const id of new Set(q.lines.map((l) => at.get(l)))) if (id) per.set(id, (per.get(id) ?? 0) + 1);
  return (
    <>
      <h1>Statements</h1>
      <div className="split side">
        <div>
          {drafts.length > 0 && <section className="sheet" aria-labelledby="drafts"><h2 id="drafts">To check</h2><ul className="list">{drafts.map((s) => <li key={s.id} className="look"><Link href={`/app/statements/${s.id}`}>{s.how === "typed" ? "A statement you are typing in" : s.file_name}</Link><small>Added {nice(dayOf(ws, s.created_at))}. Not counted until you have checked it.</small></li>)}</ul></section>}
          <section className="sheet" aria-labelledby="checked"><h2 id="checked">Checked</h2>
            {b.checks.length === 0 ? <p>No statement has been checked yet.</p> : <div className="scroll" tabIndex={0} role="region" aria-label="Checked statements"><table className="stack"><thead><tr><th scope="col">Check date</th><th scope="col">Payer</th><th scope="col" className="n">Amount</th><th scope="col" className="n">Against the one before</th><th scope="col">Questions</th></tr></thead><tbody>
              {[...b.checks].reverse().map((c) => { const x = changeOf(b, c), n = per.get(c.id) ?? 0; return <tr key={c.id}><th scope="row"><Link href={`/app/statements/${c.id}`}>{nice(c.date)}</Link><small>{HOW[b.at.get(c.id)!.how]}</small></th><td data-label="Payer">{b.payerName.get(c.payerId)}</td><td className="n" data-label="Amount">{usd(c.total)}</td><td className="n" data-label="Against the last">{x.change ? signed(x.change.difference) : "First check"}{x.change && x.now.of.length > 1 && <small>{x.now.of.length} checks together</small>}</td><td data-label="Questions">{n ? `${n} open` : "None"}</td></tr>; })}
            </tbody></table></div>}
          </section>
        </div>
        <aside className="sheet" id="add" aria-labelledby="add-h"><h2 id="add-h">Add a statement</h2><AddStatement /></aside>
      </div>
    </>
  );
}
