# @asaddu/convex-agui

AG-UI protocol integration for Convex Agents.

This component enables Convex Agents to communicate with AG-UI compatible frontends like [CopilotKit](https://copilotkit.ai).

## Status

🚧 **Work in Progress** - This component is under active development.

## Architecture

```
Frontend (CopilotKit/AG-UI client)
    ↓ AG-UI RunAgentInput (POST)
Your app's convex/http.ts (mounts AGUIHandler)
    ↓ calls
Convex Agent (@convex-dev/agent)
    ↓ Vercel AI SDK stream
Transform stream parts → AG-UI events
    ↓
SSE Response with AG-UI events
```

## Installation

```bash
npm install @asaddu/convex-agui
```

## Usage

### 1. Mount the AG-UI endpoint in your app

In your `convex/http.ts`:

```typescript
import { httpRouter } from "convex/server";
import { AGUIHandler } from "@asaddu/convex-agui";

const http = httpRouter();

// Mount AG-UI endpoint at /agui/agent
const agui = new AGUIHandler();
agui.registerRoutes(http);

export default http;
```

### 2. Configure your frontend

Point your AG-UI client (e.g., CopilotKit) to:
```
https://YOUR_CONVEX_URL/agui/agent
```

## Configuration

```typescript
const agui = new AGUIHandler({
  pathPrefix: "/custom-path", // default: "/agui"
});
```

## Development

```bash
npm install
npm run dev
```

## License

MIT
