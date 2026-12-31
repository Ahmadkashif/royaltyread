import { z } from "zod";
import type { LeaseRow } from "@/product/records";
import { api } from "@/server/api";
import { assertRoom } from "@/server/plans";
export const GET = api(({ ws }) => ({ leases: ws.data.list<LeaseRow>("lease", { order: "name", limit: 100_000 }) }));
const New = z.object({ name: z.string().trim().min(1, "Give the lease a name").max(160), county: z.string().trim().max(60).default(""), state: z.string().regex(/^[A-Z]{2}$/, "Use the two letters of the state").default("KS") });
export const POST = api(async ({ ws, body }) => {
  const given = await body(New); assertRoom(ws.id, "leases");
  const lease = ws.data.insert<LeaseRow>("lease", given); ws.record("lease.added", lease.name); return { lease };
});
