import { sampleChecks, sampleMonth, samplePdf, sampleTitle } from "@/product/sample";
import { api, download } from "@/server/api";
import { today } from "@/server/zone";
/** A made-up statement to try the reader with. */
export const GET = api(async ({ ws }) => { const c = sampleChecks(sampleMonth(today(ws))).at(-2)!; return download(new Uint8Array(await samplePdf(c)), sampleTitle(c), "application/pdf"); });
