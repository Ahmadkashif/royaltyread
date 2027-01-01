import Link from "next/link";
import type { ReactNode } from "react";
import { Do } from "@/client/account-forms";
import { Tabs } from "@/client/kit";
import { Menu } from "@/client/menu";
import { nice } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { standing } from "@/server/plans";
import { dayOf } from "@/server/zone";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const ws = await pageWorkspace();
  const { state, trialEndsAt, billing } = standing(ws.id);
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="top"><div>
        <Link className="brand" href="/app"><img src="/symbol.svg" alt="" width={30} height={30} />RoyaltyRead</Link>
        <Menu><Tabs items={[["/app", "Overview"], ["/app/statements", "Statements"], ["/app/leases", "Leases"], ["/app/questions", "Questions"], ["/app/letters", "Letters"], ["/app/year", "Year"], ["/app/settings", "Workspace"]]} />
        <div className="end row">{!ws.sample && <><Link href="/app/account">Account</Link><Do path="/api/auth/sign-out" then="/">Sign out</Do></>}</div></Menu>
      </div></header>
      {state === "sample" && <p role="note" className="banner">This is sample data, all made up. It is deleted after 24 hours. <Link href="/sign-up">Create an account to use your own</Link></p>}
      {state === "trial" && billing && <p role="note" className="banner">Free trial until {nice(dayOf(ws, trialEndsAt))}. <Link href="/app/settings#plan">See plans</Link></p>}
      {state === "ended" && <p role="note" className="banner">Your free trial has ended. You can read and export everything. <Link href="/app/settings#plan">Choose a plan to make changes</Link></p>}
      <main id="main">{children}</main>
    </>
  );
}
