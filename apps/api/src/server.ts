import { join } from "node:path";
import { staticPlugin } from "@elysia/static";
import { Elysia } from "elysia";
import { app as api } from "./app";

const ONE_YEAR = 60 * 60 * 24 * 365;

// Setting `ignorePatterns` replaces the plugin defaults: keep them so secrets are never served.
const ALWAYS_IGNORED = [".DS_Store", ".git", ".env"];

/** A client-side route such as `/admin`: GET, outside the API, no file extension. */
const isSpaRoute = (method: string, path: string) =>
  method === "GET" &&
  path !== "/api" &&
  !path.startsWith("/api/") &&
  !/\.[^/]+$/.test(path);

/**
 * The production server: the API and, when `webDist` is given, the built front.
 * In development the front is served by Vite instead, so `webDist` is omitted.
 */
export async function createServer(webDist?: string) {
  if (!webDist) return new Elysia().use(api);

  const indexHtml = join(webDist, "index.html");

  return (
    new Elysia()
      // Registered first so it also covers the static routes: unknown client routes get the SPA.
      .onError({ as: "global" }, ({ code, request, path, set }) => {
        if (code !== "NOT_FOUND" || !isSpaRoute(request.method, path)) return;
        // Both are needed, or the SPA would come back with a 404 (bad for SEO):
        // - a route that exists but throws (the plugin's wildcard, in development)
        //   gets `set.status`, which the error already set to 404;
        // - an unmatched route (production) ignores `set.status` and keeps the
        //   status of the returned Response.
        set.status = 200;
        return new Response(Bun.file(indexHtml), {
          status: 200,
          headers: {
            "content-type": "text/html;charset=utf-8",
            "cache-control": "no-cache",
          },
        });
      })
      .use(api)
      // Vite puts a content hash in these file names: a new build means new names,
      // so they can be cached forever.
      .use(
        await staticPlugin({
          assets: join(webDist, "assets"),
          prefix: "/assets",
          directive: "immutable",
          maxAge: ONE_YEAR,
        }),
      )
      // index.html and other unhashed files must be revalidated on every visit,
      // otherwise a visitor could keep an index.html pointing to deleted assets.
      .use(
        await staticPlugin({
          assets: webDist,
          prefix: "",
          directive: "no-cache",
          maxAge: null,
          ignorePatterns: [...ALWAYS_IGNORED, /^[\\/]assets[\\/]/],
        }),
      )
  );
}
