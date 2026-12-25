import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "./server";

const INDEX = '<!doctype html><html><body><div id="root"></div></body></html>';

let webDist: string;
let server: Awaited<ReturnType<typeof createServer>>;

const get = (path: string) => server.handle(new Request(`http://localhost${path}`));

beforeAll(async () => {
  // A fake Vite build: index.html, a hashed asset, an unhashed file and a secret.
  webDist = await mkdtemp(join(tmpdir(), "web-dist-"));
  await mkdir(join(webDist, "assets"));
  await writeFile(join(webDist, "index.html"), INDEX);
  await writeFile(join(webDist, "assets", "index-abc123.js"), "console.log(1)");
  await writeFile(join(webDist, "robots.txt"), "User-agent: *");
  await writeFile(join(webDist, ".env"), "SECRET=1");
});

afterAll(async () => {
  await rm(webDist, { recursive: true, force: true });
});

// The static plugin registers its routes differently when NODE_ENV is "production"
// (one route per file instead of a wildcard): the whole suite runs in both modes.
describe.each(["development", "production"])("createServer with a front build (%s)", (mode) => {
  beforeAll(async () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = mode;
    server = await createServer(webDist);
    process.env.NODE_ENV = previous;
  });

  it("serves index.html at / without long-term caching", async () => {
    const response = await get("/");

    expect(response.status).toBe(200);
    expect(await response.text()).toBe(INDEX);
    expect(response.headers.get("cache-control")).toBe("no-cache");
  });

  it("caches hashed assets forever", async () => {
    const response = await get("/assets/index-abc123.js");

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("console.log(1)");
    expect(response.headers.get("cache-control")).toBe(
      "immutable, max-age=31536000",
    );
  });

  it("serves unhashed files with revalidation", async () => {
    const response = await get("/robots.txt");

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-cache");
  });

  it("serves the SPA for client-side routes", async () => {
    const response = await get("/admin/experiences");

    expect(response.status).toBe(200);
    expect(await response.text()).toBe(INDEX);
    expect(response.headers.get("cache-control")).toBe("no-cache");
  });

  it("still routes /api to the API", async () => {
    const response = await get("/api/health");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });

  it("answers 404, not the SPA, for an unknown API route", async () => {
    const response = await get("/api/does-not-exist");

    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain('id="root"');
  });

  it("answers 404, not the SPA, for a missing file", async () => {
    const response = await get("/assets/missing.js");

    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain('id="root"');
  });

  it("never serves a .env file", async () => {
    const response = await get("/.env");

    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain("SECRET");
  });

  it("does not serve files outside the build folder", async () => {
    const response = await get("/..%2F..%2Fpackage.json");

    expect(response.status).toBe(404);
  });
});

describe("createServer without a front build (development)", () => {
  it("serves only the API", async () => {
    const apiOnly = await createServer();

    const health = await apiOnly.handle(new Request("http://localhost/api/health"));
    const root = await apiOnly.handle(new Request("http://localhost/"));

    expect(health.status).toBe(200);
    expect(root.status).toBe(404);
  });
});
