import { OIL, sampleChecks, sampleStateFile } from "@/product/sample";
import { pdf, type Person, upload } from "./helpers";

export const typed = (name = "SECRET-A", over: Record<string, unknown> = {}) => ({
  payerName: `${name} Oil Co`, checkDate: "2026-09-25", checkNo: "1001", total: 95.67,
  lines: [{ leaseName: name, printed: `${name}|1`, number: "1", county: "Barton", month: "2026-08", product: "oil", volume: 100, price: 64, gross: 6400, decimal: 0.015625, ownerGross: 100, ownerNet: 95.67, charges: [{ kind: "tax", code: "Severance tax", amount: 4.33, printed: "SEV", was: "tax" }] }], ...over,
});
export async function statement(p: Person, body = typed()) {
  const id = (await p.ok("POST", "/api/statements", { typed: true })).statement.id as string;
  await p.ok("PUT", `/api/statements/${id}`, body);
  return id;
}
const lease = async (p: Person) => (await p.ok("POST", "/api/leases", { name: "SECRET-A" })).lease.id as string;
export const stateFile = () => upload("lease.txt", sampleStateFile(sampleChecks("2026-09")), "text/plain");
const stateLease = async (p: Person) => { await p.ok("POST", "/api/state", stateFile()); return (await p.ok("GET", "/api/state")).leases[0].id as string; };
const payer = async (p: Person) => { await statement(p); return (await p.ok("GET", "/api/payers")).payers[0].id as string; };
export async function letter(p: Person, months = ["2026-08"]) {
  const payerId = await payer(p), leaseId = (await p.ok("GET", "/api/leases")).leases.find((l: { name: string }) => l.name === "SECRET-A").id;
  return (await p.ok("POST", "/api/letters", { payerId, leaseId, months, asks: ["state-volumes"] })).letter.id as string;
}
export { OIL };

/**
 * One line for each address with an id in it. `make` creates the thing as its owner and returns its address.
 * The isolation test tries every method on it from another workspace. A route that is missing here fails the test.
 */
export const cases: Record<string, { make: (p: Person) => Promise<string>; change?: unknown }> = {
  "/api/files/[id]": { make: async (p) => `/api/files/${(await p.ok("POST", "/api/files", upload("secret.pdf", pdf))).file.id}` },
  "/api/statements/[id]": { make: async (p) => `/api/statements/${await statement(p)}`, change: typed("stolen") },
  "/api/payers/[id]": { make: async (p) => `/api/payers/${await payer(p)}`, change: { name: "stolen" } },
  "/api/leases/[id]": { make: async (p) => `/api/leases/${await lease(p)}`, change: { name: "stolen" } },
  "/api/leases/[id]/match": { make: async (p) => `/api/leases/${await lease(p)}/match`, change: { stateLeaseId: null } },
  "/api/leases/[id]/figures": { make: async (p) => `/api/leases/${await lease(p)}/figures`, change: { figures: [] } },
  "/api/state/[id]": { make: async (p) => `/api/state/${await stateLease(p)}` },
  "/api/letters/[id]": { make: async (p) => `/api/letters/${await letter(p)}`, change: { note: "stolen" } },
  "/api/letters/[id]/pdf": { make: async (p) => `/api/letters/${await letter(p)}/pdf` },
};

/** Routes that do not need a workspace. Everything else must answer 401 to a stranger. */
export const open = ["/api/auth/[...all]", "/api/health", "/api/sample", "/api/contact", "/api/billing/webhook"];
