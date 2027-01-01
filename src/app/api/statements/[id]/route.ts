import { assertCanDelete } from "@/product/finished";
import { saidOf, WHY } from "@/product/kept";
import { dropStatement } from "@/product/reading";
import { draftOf, saveStatement, StatementIn, type StatementRow } from "@/product/records";
import { api } from "@/server/api";
import { assertRoom } from "@/server/plans";

export const GET = api(({ ws, params }) => { const s = ws.data.get<StatementRow>("statement", params.id, "That statement"); return { state: s.state, draft: draftOf(ws, s) }; });
export const PUT = api(async ({ ws, params, body }) => {
  const s = ws.data.get<StatementRow>("statement", params.id, "That statement"), d = await body(StatementIn), before = s.state === "checked" ? { total: s.total, date: s.check_date } : undefined;
  const fresh = new Set(d.lines.filter((l) => !l.leaseId).map((l) => `${l.leaseName}|${l.number}`)).size;
  if (fresh) assertRoom(ws.id, "leases", { adding: fresh });
  const out = saveStatement(ws, params.id, d);
  ws.record(out.first ? "statement.checked" : "statement.changed", `${d.payerName || "Check"} ${d.checkDate}`, before, { total: d.total, date: d.checkDate });
  return out;
});
export const DELETE = api(({ ws, params }) => { const was = ws.data.get<StatementRow>("statement", params.id, "That statement"); assertCanDelete(ws, was, WHY.statement); const said = saidOf(ws.data, was), s = dropStatement(ws, params.id); ws.record("statement.deleted", s.check_date ? `Check of ${s.check_date}` : s.file_name, s.state === "checked" ? { ...said, file: s.file_name, checked_by: s.checked_by, checked_at: s.checked_at } : { total: s.total }); });
