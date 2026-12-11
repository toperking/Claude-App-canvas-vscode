import * as fs from "fs";
import * as http from "http";
import { AddressInfo } from "net";
import * as path from "path";
import { contentType, resolveRequestPath } from "./paths";

export interface AppServer {
  readonly port: number;
  close(): Promise<void>;
}

/**
 * A read-only static server for the bundled app, bound to the loopback address only.
 * It tries `preferredPort` first so the page keeps the same origin (and with it the same
 * IndexedDB) from one session to the next; when that port is taken it falls back to any.
 */
export async function startAppServer(root: string, preferredPort: number | undefined): Promise<AppServer> {
  const server = http.createServer((req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { Allow: "GET, HEAD" }).end();
      return;
    }
    const file = resolveRequestPath(root, req.url ?? "/");
    if (file && fs.existsSync(file) && fs.statSync(file).isDirectory()) {
      // "/projects" -> "/projects/", as static hosts do for an export built with trailingSlash
      const url = new URL(req.url ?? "/", "http://x");
      res.writeHead(308, { Location: url.pathname + "/" + url.search }).end();
      return;
    }
    if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      const notFound = resolveRequestPath(root, "/404.html");
      res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
      if (req.method === "HEAD" || !notFound || !fs.existsSync(notFound)) res.end();
      else fs.createReadStream(notFound).pipe(res);
      return;
    }
    res.writeHead(200, {
      "Content-Type": contentType(file),
      "Cache-Control": file.includes(`_next${path.sep}static`) ? "public, max-age=31536000, immutable" : "no-cache",
      "X-Content-Type-Options": "nosniff",
    });
    if (req.method === "HEAD") res.end();
    else fs.createReadStream(file).pipe(res);
  });

  const listen = (port: number) =>
    new Promise<void>((resolve, reject) => {
      const onError = (err: Error) => {
        server.off("listening", onListening);
        reject(err);
      };
      const onListening = () => {
        server.off("error", onError);
        resolve();
      };
      server.once("error", onError);
      server.once("listening", onListening);
      server.listen(port, "127.0.0.1");
    });

  try {
    await listen(preferredPort ?? 0);
  } catch {
    await listen(0);
  }

  return {
    port: (server.address() as AddressInfo).port,
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}
