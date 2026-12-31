import type { Metadata } from "next";
import { Site } from "../site";
export const metadata: Metadata = { title: "Privacy", description: "What RoyaltyRead keeps, why, and how to delete it." };
// DRAFT: needs a lawyer's review before launch. See STATUS.md.
export default function Page() {
  return <Site><div className="text"><h1>Privacy</h1>
    <h2>What we keep</h2><p>Your account: name, email and a scrambled password. Your records: the statements you add and what was read from them, leases, state figures, questions and letters. A history of who changed what. If you write to us, your name, email and message.</p>
    <h2>Who sees it</h2><p>The people in your workspace. Statements are read on our own server and are not sent to another company. The software that reads pictures can send usage data to its maker, Microsoft. We switch that off. We do not sell data, we do not show it to mineral buyers, and we do not train models on it.</p>
    <h2>What a statement shows</h2><p>A royalty statement can show your address, owner number and income. Cover anything you do not want kept before you take a photo. We need only the table of sales, the payer, and the date and amount of the check.</p>
    <h2>Cookies</h2><p>We set cookies only to keep you signed in. There is no tracking.</p>
    <h2>Deleting</h2><p>You can delete a statement, a letter, a workspace or your account at any time. Sample workspaces are deleted after 24 hours. Backups may hold deleted records for a time.</p>
  </div></Site>;
}
