import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import { render, screen } from "@testing-library/react";
import { App } from "./App";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

describe("App: API health indicator", () => {
  afterEach(() => {
    // Restore the real fetch so a mock never leaks into another test.
    mock.restore();
  });

  it("shows a loading state before the API answers", () => {
    // A promise that never settles keeps the component in its loading state.
    spyOn(globalThis, "fetch").mockReturnValue(new Promise(() => {}));

    render(<App />);

    expect(screen.getByText(/chargement/)).toBeDefined();
  });

  it("shows ok when the API is healthy", async () => {
    spyOn(globalThis, "fetch").mockResolvedValue(json({ status: "ok" }));

    render(<App />);

    expect(await screen.findByText("API : ok")).toBeDefined();
  });

  it("shows an error when the API answers with a server error", async () => {
    spyOn(globalThis, "fetch").mockResolvedValue(
      json({ message: "boom" }, 500),
    );

    render(<App />);

    expect(await screen.findByText("API : erreur")).toBeDefined();
  });

  it("shows an error when the network request fails", async () => {
    spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("offline"));

    render(<App />);

    expect(await screen.findByText("API : erreur")).toBeDefined();
  });
});
