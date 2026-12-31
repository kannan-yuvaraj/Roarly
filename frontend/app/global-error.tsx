"use client";

// Last resort: the root layout itself failed, so none of its styles exist here.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#bdd2d8", color: "#17262b", fontFamily: "system-ui, sans-serif" }}>
        <main style={{ padding: 24, maxWidth: 480, textAlign: "center" }}>
          <title>Roarly stopped working</title>
          <h1 style={{ fontSize: 32 }}>Roarly stopped working</h1>
          <p style={{ fontSize: 18, lineHeight: 1.5 }}>Your answers so far are saved.</p>
          <button type="button" onClick={reset} style={{ font: "inherit", fontWeight: 700, padding: "12px 20px", borderRadius: 3, border: 0, background: "#0f4b59", color: "#fff", cursor: "pointer" }}>
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
