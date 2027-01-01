import { addStateFile, type StateLeaseRow } from "@/product/records";
import { api, form } from "@/server/api";
import { Oops } from "@/server/errors";
export const GET = api(({ ws }) => ({ leases: ws.data.list<StateLeaseRow>("state_lease", { limit: 100_000 }) }));
/** A production file the owner saved from the state's own website. We keep the figures, not the file. */
export const POST = api(async ({ ws, req }) => {
  const file = (await form(req)).get("file");
  if (!(file instanceof File)) throw new Oops(400, "Choose a file first.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) throw new Oops(415, "This is a zip file. Open it on your computer and add the text file inside.");
  if (bytes.includes(0)) throw new Oops(415, "This does not look like a production file. It should be plain text.");
  const name = file.name.replace(/[\u0000-\u001f\u007f/\\]/g, "_").slice(0, 200), { replaced, ...out } = addStateFile(ws, name, new TextDecoder("windows-1252").decode(bytes));
  ws.record("state.added", name, replaced.length ? { replaced } : undefined, `${out.leases.length} leases`);
  return out;
});
