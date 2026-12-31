import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
import { Site } from "../site";
export const metadata: Metadata = { title: "Pricing", description: "From $8 a month, after a 30 day free trial. Never a share of your royalties." };
const FOR: Record<string, string> = { owner: "For one owner with a few payers.", family: "For a family, or someone who looks after leases for others." };
export default function Page() {
  return <Site><h1>A flat price. Never a share of your royalties.</h1><p className="lead">Every plan does everything. Try it free for {product.trialDays} days, without a card.</p>
    <div className="plans">{product.plans.map((p) => <section className="sheet" key={p.id} aria-labelledby={p.id}><h2 id={p.id}>{p.name}</h2><p>{FOR[p.id]}</p><p className="price">${p.monthly}<small> a month</small></p><ul><li>{p.limits.leases} leases</li><li>{p.limits.statements} statements a year</li><li>{p.limits.members} people with access</li><li>{p.limits.storageMb / 1000} GB of files</li></ul><Link className="button" href="/sign-up">Start free trial</Link></section>)}
      <section aria-labelledby="after"><h2 id="after">When the trial ends</h2><p>You can still read, print and download everything. You need a plan to add or change records.</p><h2>The trial&apos;s limits</h2><p>{product.trial.limits.leases} leases, {product.trial.limits.statements} statements and {product.trial.limits.members} people. That is room for a whole year from five payers.</p></section></div></Site>;
}
