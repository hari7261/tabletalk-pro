export const pages = {
  overview: ["Dashboard", ""],
  restaurants: ["Restaurants", ""],
  plans: ["Subscription Plans", "plans"],
  billing: ["Billing", "billing"],
  "audit-logs": ["Audit Logs", "audit"],
  settings: ["Settings", "owner"],
  profile: ["My profile", ""],
  new: ["Add location", "locations"],
} as const;
export type Section = keyof typeof pages;
