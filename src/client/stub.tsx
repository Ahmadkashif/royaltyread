"use client";
import { useState } from "react";
export type Figure = { label: string; value: string; says: string; more: string };
/** One line of a royalty statement. Press a figure to hear what it means. */
export function Stub({ figures, payer, date }: { figures: Figure[]; payer: string; date: string }) {
  const [at, setAt] = useState(3), f = figures[at]!;
  return (
    <div className="stub"><p className="stub-head"><b>{payer}</b><span>Check of {date}</span></p>
      <ul className="figures">{figures.map((x, i) => <li key={x.label}><button type="button" aria-pressed={i === at} onClick={() => setAt(i)}><small>{x.label}</small>{x.value}</button></li>)}</ul>
      <div className="says" aria-live="polite"><p>{f.says}</p><small>{f.more}</small></div></div>
  );
}
