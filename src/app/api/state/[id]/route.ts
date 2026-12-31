import type { StateLeaseRow } from "@/product/records";
import { db } from "@/server/db";
import { api } from "@/server/api";
export const DELETE = api(({ ws, params }) => {
  const s = ws.data.get<StateLeaseRow>("state_lease", params.id, "That state lease");
  db().prepare("update lease set confirmed_by = null, confirmed_at = null where state_lease_id = ? and workspace_id = ?").run(s.id, ws.id);
  ws.data.remove("state_lease", s.id); ws.record("state.deleted", s.name);
});
