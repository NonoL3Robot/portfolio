import { useEffect, useState } from "react";
import { api } from "./lib/api";

type HealthState = "loading" | "ok" | "error";

export function App() {
  const [health, setHealth] = useState<HealthState>("loading");

  useEffect(() => {
    // Eden never rejects: HTTP and network failures both come back in `error`.
    api.api.health.get().then(({ data, error }) => {
      setHealth(!error && data.status === "ok" ? "ok" : "error");
    });
  }, []);

  return (
    <main>
      <h1>Portfolio</h1>
      <p>
        API :{" "}
        {health === "loading" ? "chargement…" : health === "ok" ? "ok" : "erreur"}
      </p>
    </main>
  );
}
