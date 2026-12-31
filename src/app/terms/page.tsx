import type { Metadata } from "next";
import { Site } from "../site";
export const metadata: Metadata = { title: "Terms", description: "The terms for using RoyaltyRead." };
// DRAFT: needs a lawyer's review before launch. See STATUS.md.
export default function Page() {
  return <Site><div className="text"><h1>Terms</h1>
    <h2>The service</h2><p>RoyaltyRead helps you read, compare and ask. It can misread a page, so you check every statement before it counts. It does not give legal, tax or investment advice.</p>
    <h2>Letters</h2><p>You decide whether to send a letter, and you are responsible for what it says and how you mail it.</p>
    <h2>Your records</h2><p>They stay yours. You confirm that you may add the statements you upload, for yourself or for the person you help.</p>
    <h2>Paying</h2><p>Plans are paid by the month and renew until you cancel. After you cancel you can still read and export your records. We never take a share of your royalties.</p>
    <h2>State figures</h2><p>Figures from a state are that state&apos;s. They can change, and they can be wrong.</p>
    <h2>Fair use</h2><p>Do not share accounts, try to reach other workspaces, or put the service under needless load.</p>
    <h2>If something goes wrong</h2><p>We work to keep the service running and your records safe, but we cannot promise that it never fails. Keep your own statements and exports.</p>
  </div></Site>;
}
