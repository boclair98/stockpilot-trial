// Dedicated static server and loopback preview. Never proxy the normal app or read its files.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

export const trialHost = "stockpilot-trial.coders.kr";

// Coders routes its public "web" service via Knative's internal authority.
// A forwarded header never makes an unrelated public Host valid.
function acceptsHost(req, dedicated, port) {
  if (req.headersDistinct.host?.length !== 1) return false;
  const host = req.headers.host.toLowerCase();
  if (!dedicated) return host === "localhost:" + port;
  const forwarded = req.headers["x-forwarded-host"]?.toLowerCase();
  const publicHost = name => name === trialHost || name === trialHost + ":443";
  if (forwarded !== undefined && !publicHost(forwarded) && forwarded !== host) return false;
  if (publicHost(host)) return true;
  return /^web\.proj-[a-z0-9-]+\.svc\.cluster\.local(?::(?:80|8080))?$/.test(host);
}

export async function preview(port = 0, dedicated = false, bind = "127.0.0.1") {
  const page = await readFile(new URL("../build/trial/index.html", import.meta.url), "utf8");
  const policy = page.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1];
  if (!policy?.includes("connect-src 'none'")) throw Error("Build the isolated trial before starting");
  const server = createServer((req, res) => {
    const headers = {
      "Cache-Control": dedicated ? "no-store, no-transform" : "no-store",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": policy + "; frame-ancestors 'none'",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Opener-Policy": "same-origin",
      "Content-Type": "text/html; charset=utf-8",
    };
    if (!["HEAD","GET"].includes(req.method)) return res.writeHead(405, headers).end();
    const validHost = acceptsHost(req, dedicated, server.address().port);
    if (["cookie", "authorization", "x-coders-user", "x-coders-anonymous", "service-worker"].some(k => k in req.headers)) {
      return res.writeHead(403, headers).end();
    }
    if (!validHost || !["/", "/index.html", "/trial", "/trial/"].includes(req.url)) {
      return res.writeHead(404, headers).end('<!doctype html><html lang="ko"><meta charset="utf-8"><title>체험판</title><p>체험판에서 열 수 없는 주소예요. <a href="/">가상 시세로 체험하기</a></p></html>');
    }
    res.writeHead(200, headers).end(page);
  });
  await new Promise((resolve, reject) => server.once("error", reject).listen(port, bind, resolve));
  return server;
}
