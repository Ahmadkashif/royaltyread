import { explain } from "../engine/money/change.ts";
import { addMonths } from "../engine/money/month.ts";
import type { Check, Paid } from "../engine/money/types.ts";
import type { Figure } from "../client/stub.tsx";
import { OIL, sampleChecks, type SampleCheck } from "./sample.ts";
import { count, decimal, say, sayDay, usd } from "./words.ts";

const asCheck = (c: SampleCheck, i: number): Check => ({ id: `c${i}`, payerId: c.payer, date: c.date, total: c.total, other: [], lines: c.lines.map((l, k) => ({ id: `c${i}l${k}`, lease: l.lease, property: l.lease, checkId: `c${i}`, checkDate: c.date, month: l.month, product: l.product, volume: l.volume, price: l.price, gross: l.gross, decimal: l.decimal, ownerGross: l.ownerGross, ownerNet: l.ownerNet, charges: l.charges, sums: { price: true, share: true, net: true } }) as Paid) });
/** The made-up check on the home page, worked out by the same code that explains a real one. */
export function demo(month = addMonths(new Date().toISOString().slice(0, 7), -1)) {
  const checks = sampleChecks(month).filter((c) => c.payer === OIL).map(asCheck), now = checks.at(-1)!, before = checks.at(-2)!, l = now.lines[0]!, old = before.lines[0]!, tax = l.charges[0]!.amount, change = explain(now, before, checks.slice(0, -1));
  const v = l.volume! - old.volume!, p = l.price! - old.price!;
  const figures: Figure[] = [
    { label: "Lease", value: l.property, says: `The oil came from your ${l.property} lease.`, more: "Payers often print the name in their own way. RoyaltyRead remembers which lease each one means." },
    { label: "Sale month", value: `${l.month.slice(5)}/${l.month.slice(2, 4)}`, says: `It was sold in ${say(l.month)}.`, more: "Oil is usually paid the month after it is sold. Gas often takes two months." },
    { label: "Barrels", value: count(l.volume!), says: `The whole lease sold ${count(l.volume!)} barrels, ${v < 0 ? "down" : "up"} from ${count(old.volume!)} the month before.`, more: "This is the figure to put beside what the state has on file." },
    { label: "Price", value: l.price!.toFixed(2), says: `Each barrel sold for ${usd(l.price!)}. The month before it was ${usd(old.price!)}, so the price went ${p < 0 ? "down" : "up"}.`, more: "When both the volume and the price fall, your check falls twice." },
    { label: "Decimal", value: decimal(l.decimal!), says: `Your share is ${decimal(l.decimal!)}, or about one barrel in every ${Math.round(1 / l.decimal!)}.`, more: "It should match your division order, and stay the same from check to check." },
    { label: "Your share", value: l.ownerGross!.toFixed(2), says: `${count(l.volume!)} barrels, times ${usd(l.price!)}, times your decimal, is ${usd(l.ownerGross!)}.`, more: "RoyaltyRead does this sum on every line, and marks a line where it does not work out." },
    { label: "Tax", value: tax.toFixed(2), says: `${usd(tax)} went to the state as severance tax.`, more: "Taxes and deductions are not the same. RoyaltyRead keeps them apart." },
    { label: "Paid", value: l.ownerNet!.toFixed(2), says: `That leaves ${usd(l.ownerNet!)} for you on this line.`, more: "Every line and the total of the check have to agree." },
  ];
  return { figures, payer: OIL, date: sayDay(now.date), now, before, change, names: new Map(now.lines.concat(before.lines).map((x) => [x.lease, x.property])) };
}
