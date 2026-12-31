import { count, say, sayDay, usd } from "../engine/money/month.ts";
import type { Part, Reason } from "../engine/money/change.ts";
import { type Product, productName, unit } from "../engine/money/types.ts";

export const nice = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
export const shortMonth = (m: string) => new Date(`${m.slice(0, 7)}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
export const today = () => new Date().toISOString().slice(0, 10);
export const signed = (x: number) => `${x > 0 ? "+" : ""}${usd(x)}`;
export const REASON: Record<Reason, string> = { volume: "How much was sold", price: "The price", share: "Your share", taxes: "Taxes", deductions: "Deductions", started: "New on this check", stopped: "Not on this check", corrections: "Corrections of earlier months", unclear: "Not explained by the figures", other: "Other amounts on the check" };
const each = (p: Product | null) => (p === "oil" ? "a barrel" : p === "gas" ? "an mcf" : p === "ngl" ? "a gallon" : "a unit");
const price = (x: number) => `$${x.toFixed(x < 20 ? 4 : 2)}`;

/** One plain sentence for each reason a check changed. */
export function sentence(p: Part, lease: string): string {
  const thing = productName(p.product ?? "other"), a = p.before ?? 0, b = p.after ?? 0, more = b > a, span = p.months[0] !== p.months[1] ? ` This check pays for ${p.months[1]} month${p.months[1] === 1 ? "" : "s"} of it, and the last one paid for ${p.months[0]}.` : "";
  switch (p.reason) {
    case "volume": return `${more ? "More" : "Less"} ${thing} was sold from ${lease}: ${count(b)} ${unit(p.product ?? "other")}, ${more ? "up" : "down"} from ${count(a)}.${span}`;
    case "price": return Math.abs(b - a) < 0.005 && p.product === "oil" ? `Rounding on ${lease}.` : `The ${thing} price on ${lease} went ${more ? "up" : "down"} to ${price(b)} ${each(p.product)}, from ${price(a)}.`;
    case "share": return `Your share of ${lease} changed from ${decimal(a)} to ${decimal(b)}.`;
    case "taxes": return `Taxes on ${lease} were ${usd(b)}, against ${usd(a)}.${taxWord(p)}`;
    case "deductions": return a === 0 ? `Deductions of ${usd(b)} were taken on ${lease}. There were none last time.` : b === 0 ? `No deductions were taken on ${lease}. Last time they were ${usd(a)}.` : `Deductions on ${lease} went ${more ? "up" : "down"} to ${usd(b)}, from ${usd(a)}.`;
    case "started": return `${lease} (${thing}) is on this check and was not on the last one.`;
    case "stopped": return `${lease} (${thing}) was on the last check, for ${usd(a)}, and is not on this one.`;
    case "corrections": return `Months already paid on ${lease} were paid again or taken back. They came to ${usd(b)} on this check and ${usd(a)} on the last.`;
    case "other": return `Amounts that belong to no sale, such as interest or withholding, came to ${usd(b)}, against ${usd(a)}.`;
    default: return `The figures on ${lease} do not say why. A number may be missing from the statement.`;
  }
}
const taxWord = (p: Part) => (p.amount > 0 ? " Lower taxes raise your check." : "");
/** A decimal interest without empty zeros at the end, but never cut. */
export const decimal = (d: number) => d.toFixed(8).replace(/(\.\d{4}\d*?)0+$/, "$1").replace(/^0/, "0");
export { count, say, sayDay, usd };
