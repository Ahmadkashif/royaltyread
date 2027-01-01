import type { Metadata } from "next";
import Link from "next/link";
import { Answer, StartLetter } from "@/client/question-forms";
import type { Paid } from "@/engine/money/types";
import { askable } from "@/engine/money/questions";
import { type Asked, asked, book, type LetterRow } from "@/product/records";
import { nice } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { dayOf, today } from "@/server/zone";
import { Empty, lineMap, Lines } from "../parts";

export const metadata: Metadata = { title: "Questions" };
export default async function Page() {
  const ws = await pageWorkspace(), b = book(ws), qs = asked(ws, b), at = lineMap(b), letters = ws.data.list<LetterRow>("letter"), open = qs.filter((q) => !q.answer), sent = qs.filter((q) => q.answer?.status === "asked"), done = qs.filter((q) => q.answer?.status === "settled"), lease = new Map(b.leases.map((l) => [l.id, l]));
  const card = (q: Asked) => { const letter = letters.find((l) => l.question_key === q.key), lines = q.lines.map((x) => at.get(x)).filter((x): x is Paid => !!x), can = q.lease && q.payerId && lease.get(q.lease)?.state === "KS", late = q.months.length > 0 && !q.months.some((m) => askable(m, today(ws))); return (
    <article className="sheet question" key={q.key} aria-label={q.title}><div className="split payer flip"><div><h3>{q.title}</h3><p>{q.why}</p>{q.note && <p>{q.note}</p>}</div><div>
      {q.answer && <p><small>Marked {q.answer.status} by {q.answer.by_name} on {nice(dayOf(ws, q.answer.updated_at))}.{q.answer.note && ` ${q.answer.note}`}</small></p>}
      <div className="row">{letter ? <Link className="button quiet" href={`/app/letters/${letter.id}`}>Open the letter</Link> : can && !late && q.answer?.status !== "settled" ? <StartLetter payerId={q.payerId} leaseId={q.lease} months={q.months.filter((m) => askable(m, today(ws)))} asks={q.asks} questionKey={q.key} /> : null}<Answer q={q.key} status={q.answer?.status ?? "open"} title={q.title} /></div>
      {late && can && !letter && <p><small>The Kansas request covers the last 12 months, so it does not reach this one. You can still call or write.</small></p>}
      {q.lease && !can && <p><small>Our letter rests on a Kansas law, so we do not offer it for this lease. You can still call or write to the payer.</small></p>}
      </div></div>
      {lines.length > 0 && <details><summary>See the {lines.length === 1 ? "line" : `${lines.length} lines`} behind this</summary><Lines lines={lines} b={b} title={`Lines behind: ${q.title}`} withCheck /></details>}
    </article>); };
  return (
    <>
      <h1>Questions</h1><p className="lead">These are places where the figures do not agree, or where something changed. Each may have a good reason. None of them says that anyone did wrong.</p>
      {qs.length === 0 ? <Empty title="No questions"><p>{b.checks.length ? "Nothing on your statements stands out. Add state figures to a lease to check the volumes too." : "Add a statement first. Two from the same payer tell you more than one."}</p><p><Link className="button" href={b.checks.length ? "/app/leases" : "/app/statements#add"}>{b.checks.length ? "Go to your leases" : "Add a statement"}</Link></p></Empty> : <>
        <section aria-labelledby="open"><h2 id="open">Open</h2>{open.length ? open.map(card) : <p>None. You have dealt with every question.</p>}</section>
        {sent.length > 0 && <section aria-labelledby="asked"><h2 id="asked">Asked, waiting for an answer</h2>{sent.map(card)}</section>}
        {done.length > 0 && <section aria-labelledby="settled"><h2 id="settled">Settled</h2>{done.map(card)}</section>}</>}
    </>
  );
}
