import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 4174);
const mimeTypes = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".png": "image/png", ".ico": "image/x-icon", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml" };
function isInside(target, parent) { const rel = path.relative(parent, target); return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel)); }
http.createServer((request, response) => {
  const rawPath = request.url.split("?")[0];
  const relative = rawPath === "/" ? "index.html" : decodeURIComponent(rawPath).replace(/^\/+/, "");
  const filePath = path.resolve(root, relative);
  if (!isInside(filePath, root)) { response.writeHead(403); response.end("Forbidden"); return; }
  fs.readFile(filePath, (error, data) => {
    if (error) { response.writeHead(404); response.end("Not found"); return; }
    response.writeHead(200, { "Cache-Control": "no-store", "Content-Type": mimeTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream" });
    response.end(data);
  });
}).listen(port, "127.0.0.1", () => console.log("RAPTOR designer preview running at http://127.0.0.1:" + port + "/"));
