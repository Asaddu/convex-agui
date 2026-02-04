# @asaddu/convex-agui

AG-UI protocol integration for Convex Agents.

This component enables Convex Agents to communicate with AG-UI compatible frontends like [CopilotKit](https://copilotkit.ai).

## Status

🚧 **Work in Progress** - This component is under active development.

## Architecture

```
Frontend (CopilotKit/AG-UI client)
    ↓ AG-UI RunAgentInput
HTTP Action (this component)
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

TODO: Add usage instructions once implementation is complete.

## Development

```bash
npm install
npm run dev
```
