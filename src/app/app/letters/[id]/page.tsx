import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Do } from "@/client/account-forms";
import { DatesForm, LetterForm } from "@/client/letter-form";
import { ASKS } from "@/engine/money/letter";
import { askOwner, canDelete } from "@/product/finished";
import { mailedBefore, WHY } from "@/product/kept";
import { standingOf, stops, wordsOf } from "@/product/letters";
import { book, letterMonths, type LetterRow } from "@/product/records";
import { nice, say } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { dayOf, today } from "@/server/zone";

export const metadata: Metadata = { title: "Letter" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, ws = await pageWorkspace(), l = ws.data.find<LetterRow>("letter", id); if (!l) notFound();
  const b = book(ws), payer = b.payers.find((p) => p.id === l.payer_id)!, s = standingOf(l, today(ws)), missing = l.mailed_on ? [] : stops(ws.data, l), mine: string[] = JSON.parse(l.months), months = [...new Set([...letterMonths(l.dated), ...mine])].sort().reverse();
  const before = mailedBefore(ws.data, id), paid = new Set(b.checks.filter((c) => c.payerId === l.payer_id).flatMap((c) => c.lines.filter((x) => x.lease === l.lease_id).map((x) => x.month)));
  return (
    <>
      <p className="back"><Link href="/app/letters">Letters</Link></p>
      <div className="row apart"><h1>To {payer.name}, about {b.names.get(l.lease_id)}</h1>{canDelete(ws, l) ? <Do path={`/api/letters/${id}`} method="DELETE" then="/app/letters" confirm="Delete this letter and its dates?">Delete</Do> : <p><small>{WHY.letter} {askOwner(ws)}</small></p>}</div>
      <p className={s.say === "late" || missing.length ? "note look" : "note good"}>{s.say === "draft" ? (missing.length ? missing.join(" ") : "Ready to print and mail.") : s.say === "answered" ? `Answered ${nice(l.answered_on!)}.` : s.say === "late" ? `The answer was due ${nice(s.due!)}, and none is recorded. Kansas law also lets you ask for mediation or go to court. Talk to a lawyer about that.` : `Waiting for an answer. It is due by ${nice(s.due!)}${l.received_on ? "" : ", counted from the day you mailed it. Add the day it arrived when the green card comes back"}.`}</p>
      <div className="split even">
        <div>{l.mailed_on ? <section className="sheet" aria-labelledby="then"><h2 id="then">What happened</h2><DatesForm id={id} mailed={l.mailed_on} received={l.received_on} answered={l.answered_on} tracking={l.tracking} note={l.answer_note} /><p><small>The words of the letter are kept as you mailed them. To change them, take back the mailing date. The words you mailed stay on this page.</small></p></section>
          : <><section className="sheet" aria-labelledby="words"><h2 id="words">What it says</h2><LetterForm id={id} owner={{ name: l.owner_name, address: l.owner_address }} payerAddress={payer.address} dated={l.dated} note={l.note} asks={JSON.parse(l.asks)} chosen={mine} months={months.map((m) => ({ value: m, label: `${say(m)}${paid.has(m) ? "" : ", no payment"}` }))} options={Object.entries(ASKS).map(([value, label]) => ({ value, label: `${label[0]!.toUpperCase()}${label.slice(1)}` }))} /></section>
            <section className="sheet" aria-labelledby="send"><h2 id="send">Send it</h2><ol><li>Download the letter, print it and sign it.</li><li>Send it by certified mail, with a return receipt. Keep the receipt.</li><li>Record the day here. We count the 60 days.</li></ol><DatesForm id={id} mailed={null} received={null} answered={null} tracking={l.tracking} note="" /></section></>}</div>
        <section aria-labelledby="letter"><div className="row apart"><h2 id="letter">The letter</h2><a className="button" href={`/api/letters/${id}/pdf`}>Download to print</a></div><div className="paper">{wordsOf(ws.data, l)}</div></section>
      </div>
      {before.length > 0 && <section className="sheet" aria-labelledby="before"><h2 id="before">Marked as mailed before</h2>{before.map((m) => <details key={m.id}><summary>Mailed {nice(m.mailed_on)}, taken back by {m.back_by} on {nice(dayOf(ws, m.created_at))}</summary>{(m.tracking || m.received_on || m.answered_on) && <p>{[m.tracking && `Receipt number ${m.tracking}.`, m.received_on && `Arrived ${nice(m.received_on)}.`, m.answered_on && `Answered ${nice(m.answered_on)}.`].filter(Boolean).join(" ")}</p>}{m.answer_note && <p>{m.answer_note}</p>}<div className="paper">{m.body}</div></details>)}</section>}
    </>
  );
}
