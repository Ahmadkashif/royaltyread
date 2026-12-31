import type { Metadata } from "next";
import Link from "next/link";
import { Site } from "../site";
export const metadata: Metadata = { title: "Help", description: "Taking a good photo, fixing a line, finding your lease's file, and what the words on a royalty statement mean." };
export default function Page() {
  return <Site><div className="text"><h1>Help</h1>
    <h2>Taking a photo</h2><p>Lay the page flat in good light. Hold the phone straight above it and fill the frame. Take one photo for each page. A PDF from the payer&apos;s website reads better than any photo.</p>
    <h2>A line is marked</h2><p>One of its sums does not work out. Compare the line with the page, and correct the figure that differs. If the statement really is printed that way, tick the box to keep it. It then appears under Questions.</p>
    <h2>The page could not be read</h2><p>Choose &ldquo;Type one in&rdquo; on the Statements page. You need the month, and what was paid to you. The rest makes the answers better.</p>
    <h2>Getting the state&apos;s figures for Kansas</h2><ol><li>Open the <a href="https://chasm.kgs.ku.edu/ords/oil.ogl5.SelectLeases" rel="noreferrer" target="_blank">survey&apos;s lease search</a>.</li><li>Search by the name of the lease, and pick the one in your county.</li><li>On the lease&apos;s page, save the monthly production as a text file.</li><li>In RoyaltyRead, open Leases and add the file.</li><li>Open your lease and choose the state lease that matches.</li></ol>
    <h2>Another state</h2><p>Open the lease, choose &ldquo;Type in state volumes by hand&rdquo;, and copy the monthly volumes for the whole lease. The Kansas letter is not offered for these leases.</p>
    <h2>The state has more than I was paid on</h2><p>That can be normal. Oil waits in tanks before it is sold, gas is used on the lease, and some leases have more than one buyer. If the gap lasts for months, ask the payer what they reported.</p>
    <h2>A mistake in a saved statement</h2><p>Open the statement and choose Edit. History, under Workspace, shows who changed what.</p>
    <h2>Words on a statement</h2><dl><dt><b>Decimal</b></dt><dd>Your share of everything the lease sells. It is on your division order.</dd><dt><b>Mcf</b></dt><dd>A thousand cubic feet of gas.</dd><dt><b>Severance tax</b></dt><dd>A state tax on oil and gas as they leave the ground.</dd><dt><b>Gathering, compression, treating</b></dt><dd>Costs of moving gas and making it ready to sell. Whether they may come out of your share depends on your lease.</dd><dt><b>Division order</b></dt><dd>The paper you signed that tells the payer what share is yours.</dd></dl>
    <h2>Sharing with family</h2><p>Open Workspace and invite them by email. An owner can manage people and the plan. A member can do everything else.</p>
    <h2>Still stuck?</h2><p><Link href="/contact">Write to us</Link>.</p>
  </div></Site>;
}
