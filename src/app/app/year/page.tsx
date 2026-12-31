import type { Metadata } from "next";
import Link from "next/link";
import { PrintButton } from "@/client/print-button";
import { year } from "@/engine/money/year";
import { book } from "@/product/records";
import { say, usd } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { Empty } from "../parts";

export const metadata: Metadata = { title: "Year" };
export default async function Page({ searchParams }: { searchParams: Promise<{ y?: string }> }) {
  const ws = await pageWorkspace(), b = book(ws), years = [...new Set(b.checks.map((c) => Number(c.date.slice(0, 4))))].sort((x, z) => z - x), asked = Number((await searchParams).y), on = years.includes(asked) ? asked : years[0] ?? 0;
  if (!years.length) return <><h1>Year</h1><Empty title="Nothing to add up yet"><p>Save a statement, and its totals for the year appear here.</p><p><Link className="button" href="/app/statements#add">Add a statement</Link></p></Empty></>;
  const { rows, payers } = year(b.checks, on);
  return (
    <>
      <div className="row apart"><h1>{on} totals</h1><div className="row"><a className="button" href={`/api/year?y=${on}`} download>Download for a spreadsheet</a><PrintButton /></div></div>
      {years.length > 1 && <nav aria-label="Years" className="row noprint" style={{ marginBottom: "1rem" }}>{years.map((v) => <Link key={v} className={v === on ? "button" : "button quiet"} href={`/app/year?y=${v}`} aria-current={v === on ? "page" : undefined}>{v}</Link>)}</nav>}
      <p>Counted by the date of each check, the way a 1099 form does. Compare the first figure with box 2 of the 1099-MISC each payer sends you.</p>
      {payers.map((p) => (
        <section className="sheet" key={p.payerId} aria-labelledby={`y-${p.payerId}`}><h2 id={`y-${p.payerId}`}>{b.payerName.get(p.payerId)}</h2>
          <div className="scroll" tabIndex={0} role="region" aria-label={`${b.payerName.get(p.payerId)} in ${on}`}><table className="stack"><thead><tr><th scope="col">Lease</th><th scope="col" className="n">Your share before taxes</th><th scope="col" className="n">Taxes</th><th scope="col" className="n">Deductions</th><th scope="col" className="n">Paid to you</th></tr></thead><tbody>
            {rows.filter((r) => r.payerId === p.payerId).map((r) => <tr key={r.lease}><th scope="row"><Link href={`/app/leases/${r.lease}`}>{b.names.get(r.lease)}</Link></th><td className="n" data-label="Your share">{usd(r.gross)}</td><td className="n" data-label="Taxes">{usd(r.taxes)}</td><td className="n" data-label="Deductions">{usd(r.deductions)}</td><td className="n" data-label="Paid to you">{usd(r.net)}</td></tr>)}
            <tr><th scope="row">All leases</th><td className="n" data-label="Your share"><b>{usd(p.gross)}</b></td><td className="n" data-label="Taxes"><b>{usd(p.taxes)}</b></td><td className="n" data-label="Deductions"><b>{usd(p.deductions)}</b></td><td className="n" data-label="Paid to you"><b>{usd(p.net)}</b></td></tr>
          </tbody></table></div>
          <p style={{ marginTop: "1rem" }}>{p.checks} check{p.checks !== 1 && "s"}, {usd(p.checksTotal)} in all.{p.other !== 0 && ` ${usd(p.other)} of that belongs to no sale.`}{Math.abs(p.unexplained) >= 0.05 && ` The lines and the checks differ by ${usd(p.unexplained)}.`}{p.quiet.length > 0 && ` No check from ${p.quiet.map(say).join(", ")}. A statement may be missing here.`}</p>
        </section>))}
      <p><small>For your own records and your tax preparer. This is not tax advice.</small></p>
    </>
  );
}
