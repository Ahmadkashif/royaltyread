import { z } from "zod";
import type { LeaseRow, StateLeaseRow } from "@/product/records";
import { api } from "@/server/api";
/** The owner says which state lease this is, or takes that back. */
export const POST = api(async ({ ws, params, body }) => {
  const lease = ws.data.get<LeaseRow>("lease", params.id, "That lease"), { stateLeaseId } = await body(z.object({ stateLeaseId: z.string().max(64).nullable().default(null) }));
  const to = stateLeaseId ? ws.data.get<StateLeaseRow>("state_lease", stateLeaseId, "That state lease") : null;
  const was = lease.state_lease_id ? ws.data.find<StateLeaseRow>("state_lease", lease.state_lease_id)?.name : null;
  ws.data.update("lease", lease.id, { state_lease_id: to?.id ?? null, confirmed_by: to ? ws.userName : null, confirmed_at: to ? new Date().toISOString() : null, ...(to && !lease.county ? { county: to.county } : {}), ...(to && !lease.legal ? { legal: to.legal } : {}) });
  ws.record(to ? "match.confirmed" : "match.undone", lease.name, was, to?.name);
});
