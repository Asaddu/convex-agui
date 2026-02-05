// AG-UI component - backend functions
// This component primarily provides client-side utilities (AGUIHandler)
// No backend functions are needed as the user provides their own agent logic

import { query } from "./_generated/server.js";
import { v } from "convex/values";

// Placeholder query to satisfy component structure
// Users interact with AG-UI through the client-side AGUIHandler
export const ping = query({
  args: {},
  returns: v.string(),
  handler: async () => {
    return "pong";
  },
});
