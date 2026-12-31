import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Do } from "@/client/account-forms";
import { Stub } from "@/client/stub";
import { demo } from "@/product/demo";
import { usd } from "@/product/words";
import { Steps } from "./app/parts";
import { Site } from "./site";

export const metadata: Metadata = { title: { absolute: "RoyaltyRead: see why your oil and gas royalty check changed" }, description: "Add your royalty statement as a PDF or a photo. See in plain words why the check changed, set your volumes beside the state's figures, and ask the payer in writing. For royalty owners, starting in Kansas." };
export default async function Home() {
  await connection();
  const d = demo(), fell = d.change.difference < 0;
  return (
    <Site>
      <section className="hero">
        <div className="split even"><h1>Read your royalty check like you wrote it</h1>
          <div><p>Add your oil or gas royalty statement as a PDF or a photo. RoyaltyRead tells you in plain words what each figure means, why the check changed, and what is worth asking the payer.</p>
            <div className="row"><span className="first"><Do path="/api/sample" then="/app">Try it with sample data</Do></span><Link className="button quiet" href="/sign-up">Create account</Link></div>
            <p style={{ margin: ".9rem 0 0", fontSize: "1rem" }}>The sample needs no account. Everything in it is made up.</p></div></div>
        <Stub figures={d.figures} payer={d.payer} date={d.date} />
      </section>
      <section className="band split payer">
        <div><h2>Why is it {usd(Math.abs(d.change.difference))} {fell ? "less" : "more"} this month?</h2><p>Fewer barrels, a lower price, a new deduction, a month taken back and paid again: a check can change for many reasons at once. RoyaltyRead puts a dollar amount on each one, and they add up to the difference, to the cent.</p><p>The steps here come from two made-up checks. Yours look the same.</p></div>
        <div className="sheet"><Steps change={d.change} names={d.names} before={d.before} now={d.now} limit={4} /></div>
      </section>
      <section className="band split even">
        <img className="picture" src="/shots/check.webp" alt="The checking screen: a statement on the left with one line marked, and the figures read from it on the right" width={1280} height={900} loading="lazy" />
        <div><h2>It reads the page, and you have the last word</h2><p>Statements come in many layouts. RoyaltyRead finds the columns by checking which figures multiply and add up. If a sum does not work out, it opens that line and shows you where it is on the page.</p><p>Nothing counts until you have looked at it. Your statement is read on our own server and goes to no other company.</p><p>So far it has been tried only on pages we made up, so check a real one with care. <Link href="/method">See how well it reads</Link></p></div>
      </section>
      <section className="band split even">
        <div><h2>Put your volumes beside the state&apos;s</h2><p>Kansas publishes how much oil and gas each lease produced, month by month. Save your lease&apos;s file from the survey&apos;s website and add it. RoyaltyRead suggests which lease is yours, you confirm it, and the two columns sit side by side.</p><p>Own royalties in another state? Statements, checks and yearly totals work for you too. You type the state&apos;s volumes in yourself for now.</p></div>
        <img className="picture" src="/shots/volumes.webp" alt="A table of monthly oil volumes: what the owner was paid on beside what the state has" width={1280} height={900} loading="lazy" />
      </section>
      <section className="band split even">
        <img className="picture" src="/shots/letter.webp" alt="A letter asking a payer for the reason behind each deduction, with choices beside it" width={1280} height={900} loading="lazy" />
        <div><h2>Ask in writing, and know when the answer is due</h2><p>Kansas law lets a royalty owner ask by certified mail for what the statement leaves out. The payer has 60 days. RoyaltyRead writes the letter from your own figures, and counts the days for you.</p><p>A question is not an accusation. Most differences have a plain reason, and the letter only asks for it.</p></div>
      </section>
      <section className="band"><h2>Two payers or twenty, one place for all of them</h2><p>At the end of the year you have the totals to hold beside each 1099. Share the workspace with your sister, your son or your accountant. It costs from $8 a month after a 30 day trial.</p><div className="row"><Link className="button" href="/sign-up">Create account</Link><Link className="button quiet" href="/pricing">See prices</Link></div></section>
    </Site>
  );
}
