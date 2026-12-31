import type { Stub } from "@/engine/stub/types";
import type { Truth } from "./pages";
const norm = (s: string) => s.replace(/[^a-z0-9]/gi, "").toLowerCase(), cents = (x: number) => Math.round(x * 100) / 100;
const near = (a: number | null | undefined, b: number, t = 0.0051) => a != null && Math.abs(a - b) <= t;
/** The lines whose money, or whose anything, differs from what was printed. */
export function wrongLines(s: Stub, t: Truth, all = true): string[] {
  return t.lines.flatMap((l, i) => {
    const g = s.lines[i], sum = (c: { kind: string; amount: number }[] = [], k?: string) => cents(c.filter((x) => !k || x.kind === k).reduce((n, x) => n + x.amount, 0));
    const ok = g && g.month === l.month && near(g.volume, l.volume) && near(g.price, l.price, 1e-6) && near(g.decimal, l.decimal, 1e-9) && near(g.ownerGross, l.ownerGross) && near(g.ownerNet, l.ownerNet) && near(sum(g.charges), sum(l.charges))
      && (!all || (norm(g.property) === norm(l.property) && g.product === l.product && near(sum(g.charges, "tax"), sum(l.charges, "tax"))));
    return ok ? [] : [`${t.layout} line ${i + 1}: ${JSON.stringify(g)} should be ${JSON.stringify(l)}`];
  });
}
