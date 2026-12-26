import { createServer } from "node:http";
import { readFileSync } from "node:fs";

const files = new Map();
for (const file of [
  "web/index.html",
  "web/style.css",
  "web/mark.svg",
  "web/app.js",
  ...["workspace", "kernel", "domain", "plugins/intake", "plugins/brief"].map(
    (name) => "dist/src/" + name + ".js",
  ),
]) {
  files.set(file === "web/index.html" ? "/" : "/" + file, readFileSync(file));
}
const host = "127.0.0.1";
const port = 4173;
createServer((req, res) => {
  const body = files.get(req.url);
  if (!body || req.headers.host !== host + ":" + port || req.method !== "GET") {
    res.writeHead(404).end();
    return;
  }
  res
    .writeHead(200, {
      "Content-Type": req.url.endsWith(".svg")
        ? "image/svg+xml"
        : "text/" +
          (req.url === "/"
            ? "html"
            : req.url.endsWith(".css")
              ? "css"
              : "javascript") +
          "; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy":
        "default-src 'self'; connect-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    })
    .end(body);
}).listen(port, host, () =>
  console.log("Canon Cast at http://" + host + ":" + port),
);
