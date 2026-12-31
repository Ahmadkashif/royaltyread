import { letterPdf } from "@/product/letter-pdf";
import { stops, wordsOf } from "@/product/letters";
import type { LeaseRow, LetterRow } from "@/product/records";
import { api, download } from "@/server/api";
import { Oops } from "@/server/errors";
export const GET = api(async ({ ws, params }) => {
  const l = ws.data.get<LetterRow>("letter", params.id, "That letter"), p = l.mailed_on ? [] : stops(ws.data, l);
  if (p.length) throw new Oops(409, `Not ready to print. ${p.join(" ")}`);
  const lease = ws.data.get<LeaseRow>("lease", l.lease_id);
  return download(new Uint8Array(await letterPdf(wordsOf(ws.data, l), `Request about ${lease.name}`)), `letter-${l.dated}-${lease.name.replace(/[^\w]+/g, "-")}.pdf`, "application/pdf");
});
