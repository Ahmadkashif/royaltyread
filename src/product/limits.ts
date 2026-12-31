import { db } from "../server/db.ts";
import { scoped } from "../server/scoped.ts";

/** How to count each limit of your own in product.config.ts. "members" and "storageMb" are counted by the kit. */
export const counters: Record<string, (workspaceId: string) => number> = {
  leases: (id) => scoped(id).count("lease"),
  statements: (id) => (db().prepare("select count(*) n from statement where workspace_id = ? and created_at >= ?").get(id, `${new Date().getUTCFullYear()}-01-01`) as { n: number }).n,
};
