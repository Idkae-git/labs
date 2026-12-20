import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { once } from "node:events";
import assert from "node:assert/strict";
import { createServer } from "../../apps/server/index.js";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = await createServer({ database: ":memory:" });
server.listen(0, "127.0.0.1");
await once(server, "listening");
const origin = "http://127.0.0.1:" + server.address().port;
const cleanup = [];
async function browser(user) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "labs-radio-"));
  const proc = spawn(
    process.env.CHROME_PATH ||
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--disable-background-networking",
      "--autoplay-policy=no-user-gesture-required",
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      "--remote-debugging-port=0",
      "--user-data-dir=" + dir,
      "about:blank",
    ],
    { stdio: "ignore", windowsHide: true },
  );
  cleanup.push(async () => {
    proc.kill();
    await sleep(300);
    await rm(dir, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 200,
    });
  });
  let port;
  for (let i = 0; i < 100 && !port; i++) {
    await sleep(100);
    try {
      port = (
        await readFile(path.join(dir, "DevToolsActivePort"), "utf8")
      ).split("\n")[0];
    } catch {}
  }
  assert.ok(port, "Port de débogage");
  const [page] = await (
    await fetch("http://127.0.0.1:" + port + "/json/list")
  ).json();
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await once(ws, "open");
  let seq = 0;
  const waiting = new Map();
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (waiting.has(m.id)) {
      waiting.get(m.id)(m);
      waiting.delete(m.id);
    }
  };
  const call = (method, params) =>
    new Promise((resolve) => {
      waiting.set(++seq, resolve);
      ws.send(JSON.stringify({ id: seq, method, params }));
    });
  const run = async (expression) => {
    const r = await call("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (r.result?.exceptionDetails)
      throw Error(
        r.result.exceptionDetails.exception?.description ??
          r.result.exceptionDetails.text,
      );
    return r.result.result.value;
  };
  await call("Page.navigate", {
    url: origin + "/packages/radio-engine/engine.js",
  });
  await sleep(500);
  await run(
    `(async()=>{const r=await fetch('/api/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:${JSON.stringify(user)},password:'mot de passe de démonstration'})});const {user}=await r.json();document.body.replaceChildren();window.ctx={user,project:{},record(){},save(){},transfer(){}};window.q=k=>document.querySelector('[data-k="'+k+'"]');window.mountLab=async lab=>{window.unmount?.();window.unmount=(await import('/packages/'+lab+'-engine/index.js')).mount(document.body,ctx)};await mountLab('radio');q('join').click()})()`,
  );
  return run;
}
async function until(run, expression) {
  for (let i = 0; i < 100; i++) {
    if (await run(expression)) return;
    await sleep(100);
  }
  throw Error(
    "Délai dépassé pour " +
      expression +
      " · " +
      (await run("q('status').textContent")),
  );
}
try {
  const a = await browser("StationA"),
    b = await browser("StationB");
  await Promise.all(
    [a, b].map((r) => until(r, "q('status').textContent.includes('Connecté')")),
  );
  await a(
    "q('ptt').dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}))",
  );
  await until(
    b,
    "!!document.querySelector('audio')&&document.querySelector('audio').currentTime>0.1",
  );
  await a("q('ptt').dispatchEvent(new KeyboardEvent('keyup',{code:'Space'}))");
  await until(b, "!document.querySelector('audio')");
  await Promise.all(
    [a, b].map((r) =>
      r("(async()=>{await mountLab('morse');q('join').click()})()"),
    ),
  );
  await Promise.all(
    [a, b].map((r) => until(r, "q('status').textContent.includes('Connecté')")),
  );
  await a(
    "q('key').dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}))",
  );
  await sleep(65);
  await a("q('key').dispatchEvent(new KeyboardEvent('keyup',{code:'Space'}))");
  await until(b, "q('rx').textContent.includes('· E')");
  console.log(
    "Deux navigateurs : transmission audio WebRTC, libération PTT et réception Morse vérifiées.",
  );
} finally {
  await Promise.allSettled(cleanup.map((fn) => fn()));
  server.closeAllConnections();
  server.close();
}
