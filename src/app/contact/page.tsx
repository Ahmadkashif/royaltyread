import type { Metadata } from "next";
import Link from "next/link";
import { ContactForm } from "@/client/contact-form";
import { env } from "@/server/env";
import { Site } from "../site";
export const metadata: Metadata = { title: "Contact", description: "Write to RoyaltyRead with a question, or about a statement we read wrong." };
export const dynamic = "force-dynamic";
export default function Page() {
  const to = env.named("CONTACT_EMAIL");
  return <Site><h1>Write to us</h1><div className="split even">
    <section className="sheet" aria-label="Your message"><ContactForm /></section>
    <div><h2>What helps us answer</h2><ul><li>Which page you were on, and what you expected to see.</li><li>For a number that looks wrong: the line, what we read, and what the page says.</li><li>For a statement we could not read: who sent it, and the headings of its columns.</li></ul>
      <h2>Leave out your statement</h2><p>Please don&apos;t send your statement or owner number here. Describe the layout instead.</p>
      {to && <p>You can also write to <a href={`mailto:${to}`}>{to}</a>.</p>}<p>The <Link href="/help">help page</Link> may already have the answer.</p></div>
  </div></Site>;
}
