import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "./index.js";

test("Isolation des sessions, documents, conversations et transmissions", async (t) => {
  const server = await createServer({ database: ":memory:" });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const base = "http://127.0.0.1:" + server.address().port;
  async function api(url, body, cookie, method = body ? "POST" : "GET") {
    const r = await fetch(base + "/api/" + url, {
      method,
      headers: { "Content-Type": "application/json", Cookie: cookie || "" },
      body: body ? JSON.stringify(body) : undefined,
    });
    return {
      code: r.status,
      body: await r.json(),
      cookie: r.headers.get("set-cookie")?.split(";")[0],
    };
  }
  const a = await api("register", {
    username: "Alice",
    password: "mon mot de passe",
  });
  const b = await api("register", {
    username: "Bruno",
    password: "mon mot de passe",
  });
  assert.equal(a.code, 200);
  assert.equal(b.code, 200);
  assert.equal(
    (await api("login", { username: "Alice", password: "incorrect" })).code,
    401,
  );
  const proj = await api(
    "projects",
    { lab: "logic", title: "Circuit", data: { x: 1 } },
    a.cookie,
  );
  assert.equal(proj.code, 200);
  assert.equal(
    (await api("projects/" + proj.body.item.id, null, b.cookie)).code,
    404,
  );
  assert.equal((await api("projects", null, b.cookie)).body.items.length, 0);
  assert.equal(
    (await api("messages", { room: "dm-2-3", text: "bonjour" }, a.cookie)).code,
    403,
  );
  assert.equal(
    (await api("messages", { room: "dm-1-2", text: "bonjour" }, a.cookie)).code,
    200,
  );
  assert.equal(
    (await api("messages?room=dm-1-2", null, b.cookie)).body.items.length,
    1,
  );
  const streams = [];
  for (const session of [a, b]) {
    const ac = new AbortController();
    streams.push(ac);
    await fetch(base + "/api/events?room=radio-100", {
      headers: { cookie: session.cookie },
      signal: ac.signal,
    });
  }
  const event = (user, type, data) =>
    api("event", { room: "radio-100", type, data }, user.cookie);
  assert.equal((await event(a, "PTT", { down: true })).code, 200);
  assert.equal((await event(b, "PTT", { down: true })).code, 409);
  assert.equal((await event(a, "PTT", { down: false })).code, 200);
  assert.equal((await event(b, "PTT", { down: true })).code, 200);
  assert.equal((await event(a, "KEY", { down: false, wpm: 12 })).code, 400);
  assert.equal((await event(a, "KEY", { down: true, wpm: 12 })).code, 200);
  assert.equal((await event(a, "KEY", { down: false, wpm: 12 })).code, 200);
  streams.forEach((c) => c.abort());
  assert.equal((await api("logout", {}, a.cookie)).code, 200);
  assert.equal((await api("projects", null, a.cookie)).code, 401);
  assert.equal(
    (await fetch(base + "/packages/../apps/server/index.js")).status,
    404,
  );
});

test("Confidentialité, débit, rejet cross-site et persistance après redémarrage", async (t) => {
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = await mkdtemp(join(tmpdir(), "labs-api-test-"));
  const database = join(dir, "storage.sqlite");
  let server;
  async function start() {
    server = await createServer({ database });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
  }
  async function stop() {
    if (!server?.listening) return;
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  }
  t.after(async () => {
    await stop();
    await rm(dir, { recursive: true, force: true });
  });
  await start();
  async function request(
    endpoint,
    cookie,
    body,
    extra = {},
    method = body ? "POST" : "GET",
  ) {
    return fetch(
      "http://127.0.0.1:" + server.address().port + "/api/" + endpoint,
      {
        method,
        headers: {
          "Content-Type": "application/json",
          Cookie: cookie || "",
          ...extra,
        },
        body: body ? JSON.stringify(body) : undefined,
      },
    );
  }
  assert.equal((await request("ice")).status, 401);
  const cookies = [];
  for (const username of ["Anna", "Bertrand"]) {
    const res = await request("register", "", {
      username,
      password: "mot de passe fort",
    });
    cookies.push(res.headers.get("set-cookie").split(";")[0]);
  }
  const [a, b] = cookies;
  assert.equal(
    (
      await request(
        "me",
        a,
        { private: true },
        { Origin: "https://example.invalid" },
        "PATCH",
      )
    ).status,
    403,
  );
  assert.equal(
    (await request("me", a, { private: true }, {}, "PATCH")).status,
    200,
  );
  assert.ok(
    !(await (await request("online", b)).json()).items.some(
      (x) => x.username === "Anna",
    ),
  );
  const { missions } = await import("../../packages/learning-engine/index.js");
  const draft = missions[0];
  const mission = {
    lab: draft.lab,
    title: draft.title,
    data: draft,
    public: false,
  };
  assert.equal(
    (await request("missions", a, { ...mission, data: { bad: true } })).status,
    400,
  );
  const mid = (await (await request("missions", a, mission)).json()).item.id;
  assert.equal((await request("missions/" + mid, b)).status, 404);
  assert.equal(
    (
      await request(
        "missions/" + mid,
        a,
        { ...mission, public: true },
        {},
        "PUT",
      )
    ).status,
    200,
  );
  assert.equal((await request("missions/" + mid, b)).status, 200);
  assert.equal((await request("missions/" + mid + "/versions", b)).status, 404);
  assert.equal(
    (await (await request("missions/" + mid + "/versions", a)).json()).items
      .length,
    2,
  );
  const data = {
    lab: "logic",
    title: "Automate",
    data: { step: 1 },
    public: true,
  };
  const { item } = await (await request("projects", a, data)).json();
  assert.equal(
    (
      await request(
        "projects/" + item.id,
        b,
        { ...data, title: "Usurpé" },
        {},
        "PUT",
      )
    ).status,
    403,
  );
  assert.equal(
    (await request("blocks", a, { username: "Bertrand" })).status,
    200,
  );
  assert.equal(
    (await request("messages", b, { room: "dm-1-2", text: "bloqué" })).status,
    403,
  );
  assert.equal((await (await request("gallery", b)).json()).items.length, 0);
  for (let i = 0; i < 30; i++)
    assert.equal(
      (await request("messages", b, { room: "lobby", text: "Bonjour" })).status,
      200,
    );
  assert.equal(
    (await request("messages", b, { room: "lobby", text: "Dernier" })).status,
    429,
  );
  await stop();
  await start();
  assert.equal(
    (await (await request("projects/" + item.id, a)).json()).item.data.step,
    1,
  );
  assert.equal((await request("projects/" + item.id, b)).status, 404);
});
