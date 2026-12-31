import { cents } from "@/engine/money/month";
import { book } from "@/product/records";
import { api, download } from "@/server/api";
import { Oops } from "@/server/errors";
/** One row for each sale paid in the year, for a spreadsheet or a tax preparer. */
export const GET = api(({ ws, req }) => {
  const y = new URL(req.url).searchParams.get("y") ?? String(new Date().getUTCFullYear());
  if (!/^(19|20)\d{2}$/.test(y)) throw new Oops(400, "Choose a year.");
  const b = book(ws), safe = (s: string | number | null) => { const t = String(s ?? ""), u = typeof s === "string" && /^[=+\-@\t]/.test(t) ? `'${t}` : t; return /[",\n]/.test(u) ? `"${u.replace(/"/g, '""')}"` : u; };
  const rows: (string | number | null)[][] = [["Check date", "Check number", "Payer", "Lease", "Month of sale", "Product", "Volume", "Price", "Decimal", "Your share", "Taxes", "Deductions", "Net to you"]];
  for (const c of b.checks.filter((c) => c.date.startsWith(y))) {
    const part = (l: (typeof c.lines)[number], k: string) => cents(l.charges.filter((x) => x.kind === k).reduce((t, x) => t + x.amount, 0));
    for (const l of c.lines) rows.push([c.date, b.at.get(c.id)!.check_no, b.payerName.get(c.payerId) ?? "", b.names.get(l.lease) ?? "", l.month, l.product, l.volume, l.price, l.decimal, l.ownerGross, part(l, "tax"), part(l, "deduction"), l.ownerNet]);
    for (const o of c.other) rows.push([c.date, b.at.get(c.id)!.check_no, b.payerName.get(c.payerId) ?? "", o.label, "", "", null, null, null, null, null, null, o.amount]);
  }
  return download(`\uFEFF${rows.map((r) => r.map(safe).join(",")).join("\r\n")}\r\n`, `royalties-${y}.csv`, "text/csv; charset=utf-8");
});
