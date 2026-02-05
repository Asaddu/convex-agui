import "./App.css";

function App() {
  const convexUrl = import.meta.env.VITE_CONVEX_URL?.replace(
    ".cloud",
    ".site"
  );

  return (
    <>
      <h1>Convex AG-UI Example</h1>
      <div className="card">
        <p>
          This component provides an AG-UI protocol endpoint for your Convex
          Agents.
        </p>
        <p>
          The AG-UI endpoint is available at:
          <br />
          <code>{convexUrl}/agui/agent</code>
        </p>
        <p>
          Connect an AG-UI compatible frontend (like{" "}
          <a
            href="https://copilotkit.ai"
            target="_blank"
            rel="noopener noreferrer"
          >
            CopilotKit
          </a>
          ) to this endpoint to interact with your agent.
        </p>
        <p>
          See <code>example/convex/http.ts</code> for the endpoint
          configuration.
        </p>
      </div>
    </>
  );
}

export default App;
