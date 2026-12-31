// A made-up owner with two made-up payers. No real owner, company or lease is copied.
import { PDFDocument, StandardFonts } from "pdf-lib";
import { addMonths, cents, say } from "../engine/money/month.ts";
import type { Charge, Product } from "../engine/stub/types.ts";

const num = (n: number, d = 2) => `${n < 0 ? "-" : ""}${Math.abs(n).toFixed(d).replace(/\B(?=(\d{3})+\.)/g, ",")}`;
export type SampleLine = { lease: string; no: string; county: string; month: string; product: Product; volume: number; price: number; gross: number; decimal: number; ownerGross: number; ownerNet: number; charges: Charge[] };
export type SampleCheck = { payer: string; ownerNo: string; checkNo: string; date: string; total: number; lines: SampleLine[] };
export const OIL = "Prairie Lantern Crude LLC", GAS = "Two Creeks Gas Gathering Co";
export const ADDRESS: Record<string, string> = { [OIL]: "Royalty Department\n100 Example Street\nWichita, KS 67202", [GAS]: "Owner Relations\n200 Sample Avenue\nLiberal, KS 67901" };
const wave = (i: number, k: number) => Math.sin(i * 1.7 + k * 2.3) * 0.6 + Math.sin(i * 0.9 + k) * 0.4;

/** `month` is the month the newest check came. Each check pays oil from the month before and gas from two months before. */
export function sampleChecks(month: string, count = 13): SampleCheck[] {
  const out: SampleCheck[] = [];
  const line = (lease: string, no: string, county: string, m: string, product: Product, volume: number, price: number, decimal: number, charges: (own: number) => Charge[]): SampleLine => {
    const gross = cents(volume * price), ownerGross = cents(gross * decimal), c = charges(ownerGross).map((x) => ({ ...x, amount: cents(x.amount) }));
    return { lease, no, county, month: m, product, volume, price, gross, decimal, ownerGross, charges: c, ownerNet: cents(ownerGross - c.reduce((t, x) => t + x.amount, 0)) };
  };
  const tax = (own: number): Charge => ({ kind: "tax", code: "Severance tax", amount: own * 0.0433 });
  for (let i = 0; i < count; i++) {
    const came = addMonths(month, i - count + 1), oil = addMonths(came, -1), gas = addMonths(came, -2), left = count - 1 - i;
    const price = cents(71 + 5.5 * wave(i, 1) - (left === 0 ? 6.2 : 0)), oilTax = (own: number) => [tax(own)];
    const a = [
      line("FRIESEN A", "410233", "Barton", oil, "oil", cents(612 + 70 * wave(i, 2) - (left === 0 ? 148 : 0)), price, 0.015625, oilTax),
      // The state has more oil on this lease than the statements do.
      line("HOFFMAN 2-14", "410871", "Stafford", oil, "oil", cents((388 + 40 * wave(i, 3)) * (left < 7 ? 0.8 : 1)), cents(price - 0.35), 0.03125, oilTax),
    ];
    // The newest check takes one earlier month back and pays it again.
    if (left === 1) { const m = addMonths(oil, -2), was = out.filter((c) => c.payer === OIL).at(-2)!.lines[0]!; a.push(line("FRIESEN A", "410233", "Barton", m, "oil", -was.volume, was.price, 0.015625, (own) => [tax(own)]), line("FRIESEN A", "410233", "Barton", m, "oil", cents(was.volume - 21.4), was.price, 0.015625, oilTax)); }
    out.push({ payer: OIL, ownerNo: "88123", checkNo: String(70110 + i * 137), date: `${came}-24`, total: cents(a.reduce((t, l) => t + l.ownerNet, 0)), lines: a });
    const b = [line("UNRUH UNIT 1", "2207", "Barber", gas, "gas", Math.round(5150 + 420 * wave(i, 4) - i * 45), Number((2.71 + 0.33 * wave(i, 5)).toFixed(4)), 0.02083333, (own) => [tax(own), { kind: "deduction", code: "Gathering", amount: own * 0.08 }, ...(left < 3 ? [{ kind: "deduction" as const, code: "Compression", amount: own * 0.115 }] : [])])];
    out.push({ payer: GAS, ownerNo: "300412", checkNo: String(5512 + i * 9), date: `${came}-27`, total: cents(b.reduce((t, l) => t + l.ownerNet, 0)), lines: b });
  }
  return out;
}

/** The same made-up check as a printed page, the way a payer might lay it out. */
export async function samplePdf(c: SampleCheck): Promise<Uint8Array> {
  const doc = await PDFDocument.create(), page = doc.addPage([792, 612]), f = await doc.embedFont(StandardFonts.Helvetica), b = await doc.embedFont(StandardFonts.HelveticaBold);
  const put = (s: string, x: number, y: number, o: { right?: boolean; bold?: boolean; size?: number } = {}) => { const font = o.bold ? b : f, size = o.size ?? 8.5; page.drawText(s, { x: o.right ? x - font.widthOfTextAtSize(s, size) : x, y, size, font }); };
  doc.setTitle("Made-up royalty statement"); doc.setCreator("RoyaltyRead sample");
  put(c.payer, 40, 565, { bold: true, size: 14 }); put(ADDRESS[c.payer]!.split("\n").slice(1).join(", "), 40, 551);
  put(`Owner Number: ${c.ownerNo}`, 40, 527); put("PAT SAMPLE", 40, 515); put("12 EXAMPLE ROAD, GREAT BEND KS 67530", 40, 503);
  const [y, m, d] = c.date.split("-") as [string, string, string];
  put(`Check Number: ${c.checkNo}`, 752, 565, { right: true }); put(`Check Date: ${m}/${d}/${y}`, 752, 553, { right: true });
  put("MADE-UP STATEMENT. NOT A REAL PAYMENT.", 752, 527, { right: true });
  const cols: [string, string, number][] = [["Sale", "Date", 92], ["", "Product", 142], ["", "Volume", 205], ["", "Price", 258], ["Gross", "Value", 325], ["Owner", "Decimal", 392], ["Owner", "Gross", 450], ["Severance", "Tax", 512], ["", "Gathering", 566], ["", "Compression", 630], ["Owner", "Net", 752]];
  for (const [one, two, x] of cols) { put(one, x, 470, { right: true, bold: true }); put(two, x, 459, { right: true, bold: true }); }
  page.drawLine({ start: { x: 40, y: 452 }, end: { x: 752, y: 452 }, thickness: 0.8 });
  let at = 434, last = "";
  for (const l of c.lines) {
    if (l.lease !== last) { put(`Property: ${l.no} ${l.lease}`, 40, at, { bold: true }); put(`County: ${l.county.toUpperCase()}, KS`, 300, at); at -= 15; last = l.lease; }
    const [ly, lm] = l.month.split("-") as [string, string], of = (code: string) => { const x = l.charges.find((k) => k.code === code); return x ? num(x.amount) : ""; };
    const cells = [`${lm}/${ly}`, l.product === "oil" ? "OIL" : "GAS", num(l.volume), num(l.price, l.product === "gas" ? 4 : 2), num(l.gross), l.decimal.toFixed(8), num(l.ownerGross), of("Severance tax"), of("Gathering"), of("Compression"), num(l.ownerNet)];
    cells.forEach((s, i) => s && put(s, cols[i]![2], at, { right: true })); at -= 17;
  }
  page.drawLine({ start: { x: 40, y: at + 6 }, end: { x: 752, y: at + 6 }, thickness: 0.8 });
  put("Check Total", 600, at - 10, { bold: true }); put(num(c.total), 752, at - 10, { right: true, bold: true });
  put("Keep this statement for your tax records.", 40, 40);
  return doc.save();
}

/** A made-up production file with the columns the Kansas survey describes. */
export function sampleStateFile(checks: SampleCheck[]): string {
  const head = "LEASE KID,LEASE,DOR_CODE,API_NUMBER,FIELD,PRODUCING_ZONE,OPERATOR,COUNTY,TOWNSHIP,TWN_DIR,RANGE,RANGE_DIR,SECTION,SPOT,LATITUDE,LONGITUDE,MONTH-YEAR,PRODUCT,WELLS,PRODUCTION,URL";
  const lease = (id: string, name: string, county: string, field: string, op: string) => (month: string, product: string, volume: number) => `"${id}","${name}","","","${field}","","${op}","${county}","","","","","","","","","${Number(month.slice(5))}-${month.slice(0, 4)}","${product}","1","${volume.toFixed(2)}",""`;
  const rows = [head], a = lease("900001", "Friesen 'A'", "Barton", "Example Field", "Sample Operating, Inc."), h = lease("900002", "HOFFMAN 2-14", "Stafford", "Example Field", "Sample Operating, Inc."), u = lease("900003", "UNRUH #1", "Barber", "Example Gas Area", "Made-Up Energy, LLC"), v = lease("900004", "UNRUH TRUST 3", "Barber", "Example Gas Area", "Made-Up Energy, LLC");
  const oil = checks.filter((c) => c.payer === OIL);
  oil.forEach((c, i) => { const left = oil.length - 1 - i, [f, g] = c.lines as [SampleLine, SampleLine]; rows.push(a(f.month, "O", f.volume * (1 + 0.03 * wave(i, 6))), h(g.month, "O", (left < 7 ? g.volume / 0.8 : g.volume) * (1 + 0.02 * wave(i, 7)))); });
  checks.filter((c) => c.payer === GAS).forEach((c, i) => { const l = c.lines[0]!; rows.push(u(l.month, "G", Math.round(l.volume * (1.03 + 0.01 * wave(i, 8)))), v(l.month, "G", Math.round(1900 + 200 * wave(i, 9)))); });
  return `${rows.join("\r\n")}\r\n`;
}
export const sampleMonth = (today = new Date()) => addMonths(today.toISOString().slice(0, 7), -1);
export const sampleTitle = (c: SampleCheck) => `${c.payer.split(" ").slice(0, 2).join(" ")} ${say(c.date.slice(0, 7))}.pdf`;
