import type { PayerRow } from "@/product/records";
import { api } from "@/server/api";
export const GET = api(({ ws }) => ({ payers: ws.data.list<PayerRow>("payer", { order: "name" }).map(({ id, name, address, owner_no }) => ({ id, name, address, owner_no })) }));
