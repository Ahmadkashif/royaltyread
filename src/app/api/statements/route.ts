import { z } from "zod";
import { addStatement } from "@/product/reading";
import type { StatementRow } from "@/product/records";
import { api, form } from "@/server/api";
import { Oops } from "@/server/errors";
import { assertRoom } from "@/server/plans";

const brief = ({ id, state, how, file_name, check_no, check_date, total, payer_id, created_at }: StatementRow) => ({ id, state, how, file_name, check_no, check_date, total, payer_id, created_at });
export const GET = api(({ ws }) => ({ statements: ws.data.list<StatementRow>("statement", { desc: true, limit: 100_000 }).map(brief) }));

/** A file to read, or `{"typed": true}` for one that will be typed in. */
export const POST = api(async ({ ws, req, body }) => {
  assertRoom(ws.id, "statements");
  if (!(req.headers.get("content-type") ?? "").startsWith("multipart/form-data")) {
    await body(z.object({ typed: z.literal(true) }));
    return { statement: brief(ws.data.insert<StatementRow>("statement", { state: "draft", how: "typed", file_name: "Typed in" })) };
  }
  const file = (await form(req)).get("file");
  if (!(file instanceof File)) throw new Oops(400, "Choose a file first.");
  const s = await addStatement(ws, file);
  ws.record("statement.added", s.file_name);
  return { statement: brief(s) };
});
