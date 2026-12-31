"use client";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";

/** The links in a row, or behind one button when the screen is too narrow for them. */
export function Menu({ children }: { children: ReactNode }) {
  const [open, set] = useState(false), path = usePathname();
  useEffect(() => set(false), [path]);
  return (
    <>
      <button type="button" className="menu-button quiet" aria-expanded={open} aria-controls="menu" onClick={() => set(!open)}>{open ? "Close" : "Menu"}</button>
      <div id="menu" className={open ? "menu open" : "menu"} onKeyDown={(e) => { if (e.key === "Escape") set(false); }} onClick={(e) => { if ((e.target as Element).closest("a")) set(false); }}>{children}</div>
    </>
  );
}
