import { sampleChecks, sampleMonth, samplePdf, sampleTitle } from "@/product/sample";
import { api, download } from "@/server/api";
/** A made-up statement to try the reader with. */
export const GET = api(async () => { const c = sampleChecks(sampleMonth()).at(-2)!; return download(new Uint8Array(await samplePdf(c)), sampleTitle(c), "application/pdf"); });
