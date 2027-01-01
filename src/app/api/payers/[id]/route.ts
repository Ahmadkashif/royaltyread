import { z } from "zod";
import { assertCanDelete } from "@/product/finished";
import { WHY } from "@/product/kept";
import type { PayerRow } from "@/product/records";
import { api } from "@/server/api";
import { Oops } from "@/server/errors";
const Change = z.object({ name: z.string().trim().min(1, "Give the payer a name").max(120), address: z.string().trim().max(400), owner_no: z.string().trim().max(60) }).partial();
export const PATCH = api(async ({ ws, params, body }) => {
  const was = ws.data.get<PayerRow>("payer", params.id, "That payer"), is = ws.data.update<PayerRow>("payer", params.id, await body(Change));
  ws.record("payer.changed", is.name, { name: was.name, address: was.address, owner_no: was.owner_no }, { name: is.name, address: is.address, owner_no: is.owner_no });
});
export const DELETE = api(({ ws, params }) => {
  const p = ws.data.get<PayerRow>("payer", params.id, "That payer"); assertCanDelete(ws, p, WHY.payer);
  if (ws.data.list("statement", { where: { payer_id: p.id } }).length) throw new Oops(409, "This payer has statements. Delete those first.");
  ws.data.remove("payer", p.id); ws.record("payer.deleted", p.name, { address: p.address, owner_no: p.owner_no });
});
