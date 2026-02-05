// This file shows how your app's Convex functions can work alongside the AG-UI component.
// The AG-UI integration is primarily configured in http.ts.
//
// Your app's queries, mutations, and actions go here as usual.
// The AG-UI component handles the HTTP streaming endpoint separately.

import { query } from "./_generated/server.js";

// Example: a simple health check query
export const health = query({
  args: {},
  handler: async () => {
    return { status: "ok" };
  },
});
