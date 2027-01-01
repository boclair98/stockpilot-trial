// Dedicated static server and loopback preview. Never proxy the normal app or read its files.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

export const trialHost = "stockpilot-trial.coders.kr";

export async function preview(port = 0, dedicated = false, bind = "127.0.0.1") {
  const page = await readFile(new URL("../build/trial/index.html", import.meta.url), "utf8");
  const policy = page.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1];
  if (!policy?.includes("connect-src 'none'")) throw Error("Build the isolated trial before starting");
  const server = createServer((req, res) => {
    const headers = {
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": policy + "; frame-ancestors 'none'",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Opener-Policy": "same-origin",
      "Content-Type": "text/html; charset=utf-8",
    };
    if (!["HEAD","GET"].includes(req.method)) return res.writeHead(405, headers).end();
    const expected = dedicated ? trialHost : "localhost:" + server.address().port;
    const validHost = req.headers.host === expected && req.headersDistinct.host?.length === 1;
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
