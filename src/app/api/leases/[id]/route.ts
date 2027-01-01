import { z } from "zod";
import { assertCanDelete } from "@/product/finished";
import { WHY } from "@/product/kept";
import { emptyLease, type LeaseRow } from "@/product/records";
import { api } from "@/server/api";
import { Oops } from "@/server/errors";
const Change = z.object({ name: z.string().trim().min(1, "Give the lease a name").max(160), number: z.string().trim().max(60), county: z.string().trim().max(60), state: z.string().regex(/^[A-Z]{2}$/, "Use the two letters of the state"), legal: z.string().trim().max(200), clause: z.string().trim().max(6000) }).partial();
export const PATCH = api(async ({ ws, params, body }) => {
  const was = ws.data.get<LeaseRow>("lease", params.id, "That lease"), given = await body(Change), is = ws.data.update<LeaseRow>("lease", params.id, given);
  const pick = (r: LeaseRow) => Object.fromEntries(Object.keys(given).map((k) => [k, r[k as keyof LeaseRow]]));
  ws.record("lease.changed", is.name, pick(was), pick(is)); return { lease: is };
});
export const DELETE = api(({ ws, params }) => {
  const l = ws.data.get<LeaseRow>("lease", params.id, "That lease"); assertCanDelete(ws, l, WHY.lease);
  if (!emptyLease(ws, l.id)) throw new Oops(409, "This lease has sales on a statement. Move or delete those first.");
  ws.data.remove("lease", l.id); ws.record("lease.deleted", l.name, { number: l.number, county: l.county, state: l.state, legal: l.legal, clause: l.clause });
});
