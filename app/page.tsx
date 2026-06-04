export default function Home() {
  return (
    <main style={{ fontFamily: "system-ui", padding: "2rem", maxWidth: 640 }}>
      <h1>Medium Article RAG</h1>
      <p>API endpoints:</p>
      <ul>
        <li>
          <code>GET /api/stats</code> — hyperparameters
        </li>
        <li>
          <code>POST /api/prompt</code> —{" "}
          <code>{`{ "question": "..." }`}</code>
        </li>
      </ul>
    </main>
  );
}
