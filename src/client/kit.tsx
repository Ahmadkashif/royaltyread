"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
export function Tabs({ items }: { items: [string, string][] }) {
  const at = usePathname();
  return <nav aria-label="Main">{items.map(([href, name]) => <Link key={href} href={href} aria-current={(href === "/app" ? at === href : at.startsWith(href)) ? "page" : undefined}>{name}</Link>)}</nav>;
}
