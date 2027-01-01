import Link from "next/link";
import type { ReactNode } from "react";
import { type Change, explain, type PayDay, payDays } from "@/engine/money/change";
import type { Check, Paid } from "@/engine/money/types";
import { productName, unit } from "@/engine/money/types";
import { cents } from "@/engine/money/month";
import type { Asked, Book } from "@/product/records";
import { count, decimal, nice, REASON, say, sayDay, sentence, shortMonth, signed, usd } from "@/product/words";

/** The day before this one on which the same payer paid, and why the two differ. Checks of one day count together. */
export function changeOf(b: Book, c: Check): { now: PayDay; before: PayDay | null; change: Change | null } {
  const days = payDays(b.checks.filter((x) => x.payerId === c.payerId)), at = days.findIndex((d) => d.date === c.date), now = days[at]!, before = days[at - 1] ?? null;
  return { now, before, change: before && explain(now, before, days.slice(0, at)) };
}
const headOf = (c: Check | PayDay) => ("of" in c && c.of.length > 1 ? `${c.of.length} checks of ${sayDay(c.date)}` : `Check of ${sayDay(c.date)}`);

/** From the last check to this one, one step for each reason. The bars start where the one above ended. */
export function Steps({ change, names, before, now, limit }: { change: Change; names: Map<string, string>; before: Check; now: Check; limit?: number }) {
  const parts = change.parts, shown = limit && parts.length > limit + 1 ? parts.slice(0, limit) : parts, rest = cents(parts.slice(shown.length).reduce((t, p) => t + p.amount, 0));
  const rows: { key: string; head: string; text?: string; amount: number; from: number; to: number; end?: boolean }[] = [{ key: "from", head: headOf(before), amount: change.from, from: 0, to: change.from, end: true }];
  let at = change.from;
  for (const [i, p] of shown.entries()) { rows.push({ key: `${i}`, head: REASON[p.reason], text: sentence(p, names.get(p.lease) ?? "this lease"), amount: p.amount, from: at, to: at + p.amount }); at += p.amount; }
  if (shown.length < parts.length) rows.push({ key: "rest", head: `${parts.length - shown.length} smaller reasons`, amount: rest, from: at, to: at + rest });
  rows.push({ key: "to", head: headOf(now), amount: change.to, from: 0, to: change.to, end: true });
  // Small steps on a large check would be slivers, so the scale starts near the lowest point when it can.
  const lo = Math.min(...rows.flatMap((r) => (r.end ? [r.to] : [r.from, r.to]))), hi = Math.max(...rows.flatMap((r) => [r.from, r.to])), base = lo > 0 ? Math.max(0, lo - (hi - lo) * 0.6) : lo, wide = hi - base || 1, x = (v: number) => ((Math.max(base, Math.min(hi, v)) - base) / wide) * 100;
  return (
    <table className="why"><caption className="hide">Why the check changed, step by step</caption><thead className="hide"><tr><th scope="col">Reason</th><th scope="col">Amount</th><th scope="col">Drawn</th></tr></thead><tbody>
      {rows.map((r) => <tr key={r.key} className={r.end ? "end-row" : undefined}>
        <th scope="row"><b>{r.head}</b>{r.text && <span>{r.text}</span>}</th>
        <td className="n">{r.end ? usd(r.amount) : signed(r.amount)}</td>
        <td className="bar" aria-hidden="true"><i className={r.end ? "whole" : r.amount < 0 ? "down" : "up"} style={{ left: `${x(Math.min(r.from, r.to))}%`, width: `max(3px, ${x(Math.max(r.from, r.to)) - x(Math.min(r.from, r.to))}%)` }} /></td>
      </tr>)}
    </tbody></table>
  );
}

/** The checks from one payer over time. Each column opens its check. */
export function Checks({ checks, name }: { checks: Check[]; name: string }) {
  const last = checks.slice(-13), hi = Math.max(1, ...last.map((c) => c.total)), low = Math.min(0, ...last.map((c) => c.total)), span = hi - low, top = last.findIndex((c) => c.total === hi);
  return (
    <ol className="checks" aria-label={`Checks from ${name}`}>
      {last.map((c, i) => <li key={c.id}><Link href={`/app/statements/${c.id}`} title={`${sayDay(c.date)}: ${usd(c.total)}`}>
        <span className="hide">{nice(c.date)}, {usd(c.total)}</span><span className="amount" aria-hidden="true">{i === top || i === last.length - 1 ? usd(Math.round(c.total)).replace(/\.00$/, "") : ""}</span>
        <i style={{ height: `${Math.max(2, (Math.abs(c.total) / span) * 100)}px` }} className={i === last.length - 1 ? "new" : undefined} />
        <small aria-hidden="true">{shortMonth(c.date).split(" ")[0]}</small>
      </Link></li>)}
    </ol>
  );
}

/** Statement lines as a table. Used wherever a figure has to show what is behind it. */
export function Lines({ lines, b, title, withCheck }: { lines: Paid[]; b: Book; title: string; withCheck?: boolean }) {
  const some = lines.some((l) => l.charges.some((c) => c.kind === "deduction"));
  return (
    <div className="scroll" tabIndex={0} role="region" aria-label={title}><table className="lines stack"><thead><tr><th scope="col">Lease</th><th scope="col">Month sold</th><th scope="col" className="n">Volume</th><th scope="col" className="n">Price</th><th scope="col" className="n">Your share of the lease</th><th scope="col" className="n">Before taxes</th><th scope="col" className="n">Taxes{some && " and deductions"}</th><th scope="col" className="n">Paid to you</th></tr></thead><tbody>
      {lines.map((l) => <tr key={l.id}>
        <th scope="row"><Link href={`/app/leases/${l.lease}`}>{b.names.get(l.lease)}</Link>{withCheck && <small><Link href={`/app/statements/${l.checkId}`}>Check of {nice(l.checkDate)}</Link></small>}{(l.sums.price === false || l.sums.share === false || l.sums.net === false) && <small className="mark">A sum does not work out</small>}</th>
        <td data-label="Month sold">{say(l.month)}<small>{productName(l.product)}</small></td>
        <td className="n" data-label="Volume">{l.volume === null ? "Not given" : <>{count(l.volume)}<small>{unit(l.product)}</small></>}</td>
        <td className="n" data-label="Price">{l.price === null ? "Not given" : `$${l.price.toFixed(l.price < 20 ? 4 : 2)}`}</td>
        <td className="n" data-label="Your decimal">{l.decimal === null ? "Not given" : decimal(l.decimal)}</td>
        <td className="n" data-label="Before taxes">{l.ownerGross === null ? "Not given" : usd(l.ownerGross)}</td>
        <td className="n" data-label="Taken out">{l.charges.length ? l.charges.map((c, i) => <span className="charge" key={i}>{c.code || (c.kind === "tax" ? "Tax" : "Deduction")} {usd(c.amount)}</span>) : "None"}</td>
        <td className="n" data-label="Paid to you"><b>{l.ownerNet === null ? "Not given" : usd(l.ownerNet)}</b></td>
      </tr>)}
    </tbody></table></div>
  );
}

/** Paid volume beside the state's, month by month. */
export function Beside({ rows, product, name }: { rows: { month: string; paid: number | null; state: number | null }[]; product: "oil" | "gas"; name: string }) {
  const last = rows.slice(-18), hi = Math.max(1, ...last.flatMap((r) => [r.paid ?? 0, r.state ?? 0]));
  return (
    <figure className="beside"><figcaption><b>{name}, {product}, in {unit(product)}</b><span className="legend"><i className="paid" />You were paid on</span><span className="legend"><i className="state" />The state has</span></figcaption>
      <div className="scroll" tabIndex={0} role="region" aria-label={`${name}: paid ${product} volume beside the state's`}><table><thead><tr><th scope="col">Month</th><th scope="col" className="n">You</th><th scope="col" className="n">State</th><th scope="col" className="n">Difference</th><th scope="col"><span className="hide">Drawn</span></th></tr></thead><tbody>
        {last.map((r) => <tr key={r.month}><th scope="row">{shortMonth(r.month)}</th><td className="n">{r.paid === null ? "Not paid" : count(r.paid)}</td><td className="n">{r.state === null ? "No figure" : count(r.state)}</td><td className="n">{r.paid !== null && r.state ? pct(r.paid, r.state) : ""}</td><td className="pair" aria-hidden="true"><i className="paid" style={{ width: `${(Math.max(0, r.paid ?? 0) / hi) * 100}%` }} /><i className="state" style={{ width: `${((r.state ?? 0) / hi) * 100}%` }} /></td></tr>)}
      </tbody></table></div></figure>
  );
}
const pct = (a: number, b: number) => { const p = Math.round(((a - b) / b) * 100) || 0; return `${p > 0 ? "+" : ""}${p}%`; };
export const Empty = ({ title, children }: { title: string; children: ReactNode }) => <div className="sheet empty"><h2>{title}</h2>{children}</div>;
export const lineMap = (b: Book) => new Map(b.checks.flatMap((c) => c.lines.map((l) => [l.id, l] as const)));
export const openOnly = (qs: Asked[]) => qs.filter((q) => !q.answer);
