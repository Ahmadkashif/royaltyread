/** Everything a product changes first. Safe to import anywhere: no secrets here. */
export type Limits = { members: number; storageMb: number } & Record<string, number>;
export type Plan = {
  id: string;
  name: string;
  /** Shown to buyers. The amount charged is set in Stripe under the price id. */
  monthly: number;
  currency: string;
  /** Name of the environment variable that holds the Stripe price id. */
  stripePriceEnv?: string;
  limits: Limits;
};

export const product = {
  name: "RoyaltyRead",
  /** Short, lower case. Used for cookies and file names. */
  slug: "royaltyread",
  port: 5204,
  trialDays: 30,
  /** What a new workspace gets during its trial, and what a sample workspace gets. */
  trial: { id: "trial", name: "Free trial", monthly: 0, currency: "USD", limits: { members: 3, storageMb: 300, leases: 15, statements: 60 } } as Plan,
  plans: [
    { id: "owner", name: "Owner", monthly: 8, currency: "USD", stripePriceEnv: "STRIPE_PRICE_OWNER", limits: { members: 2, storageMb: 1000, leases: 15, statements: 60 } },
    { id: "family", name: "Family", monthly: 19, currency: "USD", stripePriceEnv: "STRIPE_PRICE_FAMILY", limits: { members: 10, storageMb: 5000, leases: 150, statements: 600 } },
  ] as Plan[],
  uploads: {
    maxMb: 20,
    /** Checked against the bytes of the file, not its name. */
    types: ["application/pdf", "image/png", "image/jpeg", "image/webp", "text/csv", "text/plain",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  },
};
