import { createServer } from "node:http";
import { readFileSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { Local, Invalid } from "../dist/src/local.js";

const files = new Map();
for (const file of [
  "web/index.html",
  "web/style.css",
  "web/mark.svg",
  "web/app.js",
  ...["workspace", "kernel", "domain", "plugins/intake", "plugins/brief"].map(
    (name) => "dist/src/" + name + ".js",
  ),
])
  files.set(file === "web/index.html" ? "/" : "/" + file, readFileSync(file));

const address = "127.0.0.1:4174";
const dir = process.env.CANONCAST_HOME || join(homedir(), ".canoncast");
mkdirSync(dir, { recursive: true, mode: 0o700 });
const local = new Local(join(dir, "workspace.sqlite"));
createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.headers.host === address) {
    const body = files.get(req.url);
    if (body && req.method === "GET") {
      const type =
        req.url === "/"
          ? "html"
          : req.url.endsWith(".css")
            ? "css"
            : "javascript";
      res
        .writeHead(200, {
          "Content-Type": req.url.endsWith(".svg")
            ? "image/svg+xml"
            : "text/" + type + "; charset=utf-8",
        })
        .end(body);
      return;
    }
    if (
      req.url === "/api" &&
      req.method === "POST" &&
      req.headers.origin === "http://" + address &&
      req.headers["content-type"] === "application/json"
    ) {
      try {
        let raw = "";
        req.setEncoding("utf8");
        for await (const part of req) {
          raw += part;
          if (raw.length > 300000) throw new Invalid();
        }
        const input = JSON.parse(raw);
        if (!input || typeof input !== "object") throw new Invalid();
        const data = local.request(input);
        res
          .writeHead(200, { "Content-Type": "application/json" })
          .end(JSON.stringify(data));
      } catch (error) {
        res
          .writeHead(
            error instanceof Invalid || error instanceof SyntaxError
              ? 400
              : 500,
          )
          .end();
      }
      return;
    }
  }
  res.writeHead(404).end();
}).listen(4174, "127.0.0.1", () =>
  console.log("Canon Cast at http://" + address),
);
