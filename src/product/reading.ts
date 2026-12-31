import { CannotRead } from "../engine/read/pdf.ts";
import { type Page, readStatement } from "../engine/read/pages.ts";
import { deleteFile, type FileRow, readFile, saveFile } from "../server/files.ts";
import { Oops } from "../server/errors.ts";
import type { Workspace } from "../server/workspace.ts";
import type { StatementRow, StoredPage } from "./records.ts";

// One page is read at a time, so that ten photos at once cannot use up the server.
let queue: Promise<unknown> = Promise.resolve(), waiting = 0;
export async function inTurn<T>(run: () => Promise<T>): Promise<T> {
  if (waiting >= 12) throw new Oops(503, "Many pages are being read right now. Try again in a minute.");
  waiting++;
  const mine = queue.then(run, run);
  queue = mine.catch(() => {});
  try { return await mine; } finally { waiting--; }
}

type Where = Pick<Workspace, "id" | "data"> & { userId: string | null };
export async function addStatement(ws: Where, given: File | { name: string; bytes: Uint8Array }): Promise<StatementRow> {
  const file = await saveFile(ws.id, ws.userId, given), made: FileRow[] = [file];
  try {
    const twin = ws.data.list<StatementRow & { file_hash: string }>("statement", { where: { file_hash: file.sha256 } })[0];
    if (twin) throw new Oops(409, `This file is already here, added as "${twin.file_name}".`, "same_file");
    const r = await inTurn(() => readStatement(new Uint8Array(readFile(ws.id, file.id).data), file.type));
    const pages: StoredPage[] = [];
    for (const [i, p] of r.pages.entries()) pages.push({ width: p.width, height: p.height, file: p.picture ? await keep(ws, p, `${file.name}, page ${i + 1}.webp`, made) : null });
    return ws.data.insert<StatementRow>("statement", { state: "draft", how: r.how, file_id: file.id, file_name: file.name, file_hash: file.sha256, reading: { ...r.stub, unsure: r.unsure }, pages });
  } catch (e) {
    for (const f of made) deleteFile(ws.id, f.id);
    if (e instanceof CannotRead) throw new Oops(422, e.message, "cannot_read");
    throw e;
  }
}
async function keep(ws: Where, p: Page, name: string, made: FileRow[]) {
  const f = await saveFile(ws.id, ws.userId, { name, bytes: p.picture! }); made.push(f); return f.id;
}
export function dropStatement(ws: Where, id: string) {
  const s = ws.data.remove<StatementRow>("statement", id, "That statement");
  for (const f of [s.file_id, ...(JSON.parse(s.pages) as StoredPage[]).map((p) => p.file)]) if (f) try { deleteFile(ws.id, f); } catch { /* It is gone already. */ }
  return s;
}
