import { FiguresIn, type LeaseRow, typeFigures } from "@/product/records";
import { api } from "@/server/api";
export const PUT = api(async ({ ws, params, body }) => {
  const lease = ws.data.get<LeaseRow>("lease", params.id, "That lease"), { figures } = await body(FiguresIn);
  const before = typeFigures(ws, lease.id, figures); ws.record("figures.typed", lease.name, before.length ? before : undefined, `${figures.length} months`);
});
