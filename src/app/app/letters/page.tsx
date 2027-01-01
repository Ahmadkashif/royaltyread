import type { Metadata } from "next";
import Link from "next/link";
import { NewLetterForm } from "@/client/question-forms";
import { standingOf } from "@/product/letters";
import { book, type LetterRow } from "@/product/records";
import { nice } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { dayOf, today } from "@/server/zone";

export const metadata: Metadata = { title: "Letters" };
export default async function Page() {
  const ws = await pageWorkspace(), b = book(ws), rows = ws.data.list<LetterRow>("letter", { desc: true }), pairs = [...new Map(b.checks.flatMap((c) => c.lines.filter((l) => b.leases.find((x) => x.id === l.lease)?.state === "KS").map((l) => [`${c.payerId}|${l.lease}`, { payerId: c.payerId, leaseId: l.lease, label: `${b.names.get(l.lease)}, to ${b.payerName.get(c.payerId)}` }] as const))).values()].sort((x, y) => x.label.localeCompare(y.label));
  return (
    <>
      <h1>Letters</h1>
      <div className="split side"><section className="sheet" aria-labelledby="yours"><h2 id="yours">Your letters</h2>
        {rows.length === 0 ? <p>You have not written a letter yet. Start one here, or from a <Link href="/app/questions">question</Link>.</p> : <ul className="list">{rows.map((l) => { const s = standingOf(l, today(ws)); return <li key={l.id} className={s.say === "late" ? "look" : undefined}><Link href={`/app/letters/${l.id}`}>{b.payerName.get(l.payer_id)}, about {b.names.get(l.lease_id)}</Link><small>{s.say === "draft" ? `Not mailed yet. Started ${nice(dayOf(ws, l.created_at))}.` : s.say === "answered" ? `Answered ${nice(l.answered_on!)}.` : s.say === "late" ? `No answer yet. It was due ${nice(s.due!)}.` : `Mailed ${nice(l.mailed_on!)}. The answer is due by ${nice(s.due!)}.`}</small></li>; })}</ul>}
      </section>
      <aside><section className="sheet" aria-labelledby="new"><h2 id="new">New letter</h2>{pairs.length ? <NewLetterForm pairs={pairs} /> : <p>The letter is for Kansas leases. Add a statement with one first.</p>}</section>
        <section aria-labelledby="law"><h2 id="law">What Kansas law gives you</h2><p>A royalty owner can ask, by certified mail, for what the statement leaves out: where the lease is, the volumes reported to the state, and what each deduction was for. The payer has 60 days to answer, by certified mail too. The request can reach back 12 months. This is <a href="https://ksrevisor.gov/statutes/chapters/ch55/055_016_0022.html" rel="noreferrer" target="_blank">K.S.A. 55-1622</a>.</p><p><small>This is general information, not legal advice.</small></p></section></aside></div>
    </>
  );
}
