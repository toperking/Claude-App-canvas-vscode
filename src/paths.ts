import * as path from "path";

/**
 * Maps a request URL path to a file inside `root`, the way a static host serves a
 * Next.js export with `trailingSlash: true`:
 *   "/"            -> root/index.html
 *   "/projects/"   -> root/projects/index.html
 *   "/_next/x.js"  -> root/_next/x.js
 * The query string is ignored (Next appends `?_rsc=...` to payload fetches).
 * Returns null for anything that would leave `root`.
 */
export function resolveRequestPath(root: string, urlPath: string): string | null {
  let pathname: string;
  try {
    pathname = decodeURIComponent(new URL(urlPath, "http://x").pathname);
  } catch {
    return null;
  }
  if (pathname.includes("\0")) return null;
  if (pathname.endsWith("/")) pathname += "index.html";

  const base = path.resolve(root);
  const full = path.resolve(base, "." + pathname);
  const rel = path.relative(base, full);
  if (rel === "" || rel.startsWith("..") || path.isAbsolute(rel)) return null;
  return full;
}

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  // Next's static-export client accepts RSC payloads served as text/plain
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
};

export function contentType(file: string): string {
  return TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream";
}
