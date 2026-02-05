import { defineApp } from "convex/server";
import agui from "@asaddu/convex-agui/convex.config.js";

const app = defineApp();
app.use(agui);

export default app;
