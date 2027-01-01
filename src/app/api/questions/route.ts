import { randomUUID } from "node:crypto";
import { z } from "zod";
import { asked } from "@/product/records";
import { api } from "@/server/api";
import { db } from "@/server/db";
import { notFound } from "@/server/errors";
export const GET = api(({ ws }) => ({ questions: asked(ws) }));
/** Mark a question as asked or settled, or open it again. */
export const POST = api(async ({ ws, body }) => {
  const { key, status, note } = await body(z.object({ key: z.string().max(300), status: z.enum(["open", "asked", "settled"]), note: z.string().trim().max(1000).default("") }));
  const q = asked(ws).find((x) => x.key === key); if (!q) throw notFound("That question"); const was = q.answer && { status: q.answer.status, note: q.answer.note, by: q.answer.by_name, at: q.answer.updated_at };
  if (status === "open") db().prepare("delete from answer where workspace_id = ? and key = ?").run(ws.id, key);
  else db().prepare("insert into answer (id, workspace_id, key, status, title, note, by_name) values (?, ?, ?, ?, ?, ?, ?) on conflict (workspace_id, key) do update set status = excluded.status, note = excluded.note, by_name = excluded.by_name, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')").run(randomUUID(), ws.id, key, status, q.title, note, ws.userName);
  ws.record(`question.${status === "open" ? "reopened" : status}`, q.title, was ?? undefined, note || undefined);
});
