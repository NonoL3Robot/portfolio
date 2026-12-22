import { Elysia } from "elysia";

// The app is defined apart from `listen` so tests can call `app.handle()`
// without starting a real server.
export const app = new Elysia({ prefix: "/api" }).get("/health", () => ({
  status: "ok" as const,
}));

// Imported by the front as a type only, for the Eden client.
export type App = typeof app;
