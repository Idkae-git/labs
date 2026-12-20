import http from "node:http";
import { validateMission } from "../../packages/learning-engine/index.js";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import { mkdir, readFile, realpath } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const derive = promisify(scrypt);
const root = fileURLToPath(new URL("../../", import.meta.url));
const now = () => Date.now();
const hash = (x) => createHash("sha256").update(x).digest("hex");
const fail = (code, message) => {
  throw Object.assign(new Error(message), { code });
};
const check = (condition, message = "Données invalides") => {
  if (!condition) fail(400, message);
};
const str = (x, max) =>
  typeof x === "string" && x.trim().length > 0 && x.length <= max;
const labs = ["morse", "radio", "crypto", "network", "logic"];
const mime = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
};
export async function createServer({
  database = process.env.LABS_DB || path.join(root, "data/labs.sqlite"),
} = {}) {
  if (database !== ":memory:")
    await mkdir(path.dirname(database), { recursive: true });
  const iceServers = JSON.parse(process.env.ICE_SERVERS_JSON || "[]");
  if (
    !Array.isArray(iceServers) ||
    iceServers.some(
      (s) =>
        !s ||
        ![s.urls]
          .flat()
          .every(
            (url) =>
              typeof url === "string" && /^(stun|stuns|turn|turns):/.test(url),
          ),
    )
  )
    throw Error("Configuration ICE_SERVERS_JSON invalide");
  const db = new DatabaseSync(database);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,username TEXT UNIQUE COLLATE NOCASE,password TEXT NOT NULL,profile TEXT DEFAULT '{}');
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER REFERENCES users,expires INTEGER);
 CREATE TABLE IF NOT EXISTS objects(id INTEGER PRIMARY KEY,kind TEXT,owner INTEGER REFERENCES users,title TEXT,lab TEXT,data TEXT,public INTEGER,version INTEGER DEFAULT 1,created INTEGER);
 CREATE TABLE IF NOT EXISTS mission_versions(mission INTEGER REFERENCES objects ON DELETE CASCADE,version INTEGER,title TEXT,data TEXT,created INTEGER,PRIMARY KEY(mission,version));
 CREATE TABLE IF NOT EXISTS results(id INTEGER PRIMARY KEY,owner INTEGER REFERENCES users,skill TEXT,success INTEGER,detail TEXT,created INTEGER);
 CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY,owner INTEGER REFERENCES users,room TEXT,text TEXT,created INTEGER);
 CREATE INDEX IF NOT EXISTS room_log ON messages(room,id);
 CREATE TABLE IF NOT EXISTS relations(owner INTEGER,target INTEGER,kind TEXT,PRIMARY KEY(owner,target,kind));
 CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY,owner INTEGER,subject TEXT,text TEXT,created INTEGER);
 CREATE TRIGGER IF NOT EXISTS mission_snapshot AFTER UPDATE OF version ON objects WHEN NEW.kind='missions'
 BEGIN INSERT INTO mission_versions VALUES(NEW.id,NEW.version,NEW.title,NEW.data,unixepoch()*1000); END;
 CREATE TRIGGER IF NOT EXISTS mission_initial AFTER INSERT ON objects WHEN NEW.kind='missions'
 BEGIN INSERT INTO mission_versions VALUES(NEW.id,NEW.version,NEW.title,NEW.data,NEW.created); END;
 PRAGMA user_version=2;`);
  const members = new Map(),
    buckets = new Map(),
    presence = new Map(),
    transmit = new Map();
  let activeDerivations = 0;
  async function derivePassword(password, salt) {
    if (activeDerivations >= 3)
      fail(429, "Authentification occupée, réessayez.");
    activeDerivations++;
    try {
      return await derive(password, salt, 64);
    } finally {
      activeDerivations--;
    }
  }
  const sql = (s) => db.prepare(s);
  const blocked = (a, b) =>
    sql(
      "SELECT 1 FROM relations WHERE kind='block' AND ((owner=? AND target=?) OR (owner=? AND target=?))",
    ).get(a, b, b, a);
  const profile = (u) => ({
    id: u.id,
    username: u.username,
    ...JSON.parse(u.profile),
  });
  const object = (r) => ({
    ...r,
    public: !!r.public,
    data: JSON.parse(r.data),
  });
  function rate(key, max, interval) {
    let b = buckets.get(key);
    if (!b || b.until <= now()) {
      b = { n: 0, until: now() + interval };
      buckets.set(key, b);
    }
    if (++b.n > max) fail(429, "Limite de débit atteinte");
  }
  function channel(room, uid) {
    check(
      typeof room === "string" && /^[a-z0-9_-]{1,80}$/.test(room),
      "Salon invalide",
    );
    if (/^(?:radio-|morse-)?dm-/.test(room)) {
      const m =
        /^(?:morse-)?dm-([1-9]\d*)-([1-9]\d*)$/.exec(room) ||
        /^radio-dm-([1-9]\d*)-([1-9]\d*)-\d{1,9}-(?:am|fm|usb|lsb|cw)$/.exec(
          room,
        );
      if (
        !m ||
        Number(m[1]) >= Number(m[2]) ||
        !m.slice(1).includes(String(uid)) ||
        blocked(+m[1], +m[2])
      )
        fail(403, "Salon privé");
    }
  }
  function emit(room, from, type, data, to) {
    for (const [id, m] of members.get(room) || []) {
      if ((to != null && to !== id) || blocked(id, from)) continue;
      if (m.res.writableLength > 131072) {
        m.res.destroy();
        continue;
      }
      m.res.write(
        "data: " + JSON.stringify({ room, from, type, data }) + "\n\n",
      );
    }
  }
  const cleanup = setInterval(() => {
    db.prepare("DELETE FROM sessions WHERE expires<?").run(now());
    for (const [k, b] of buckets) if (b.until <= now()) buckets.delete(k);
    for (const [id, t] of presence) if (t < now() - 90000) presence.delete(id);
    for (const peers of members.values())
      for (const [id, m] of peers) {
        if (m.expires <= now()) {
          m.res.end();
          continue;
        }
        presence.set(id, now());
        m.res.write(": maintien\n\n");
      }
  }, 20000).unref();
  const server = http.createServer(async (req, res) => {
    const reply = (value, status = 200) => {
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(value));
    };
    try {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Referrer-Policy", "same-origin");
      res.setHeader("X-Frame-Options", "DENY");
      const u = new URL(req.url, "http://localhost"),
        p = u.pathname,
        method = req.method;
      if (!p.startsWith("/api/")) {
        if (!["GET", "HEAD"].includes(method)) fail(405, "Méthode interdite");
        const packages = p.startsWith("/packages/"),
          base = path.join(root, packages ? "packages" : "apps/web");
        const rel = decodeURIComponent(
          packages ? p.slice(10) : p === "/" ? "index.html" : p.slice(1),
        );
        if (
          !rel ||
          rel.split(/[\\/]/).some((s) => s.startsWith(".")) ||
          /[:\\]/.test(rel)
        )
          fail(404, "Introuvable");
        const ext = path.extname(rel);
        if (
          !mime[ext] ||
          (packages && ![".css", ".js", ".svg", ".png"].includes(ext)) ||
          /\.test\.js$/.test(rel)
        )
          fail(404, "Introuvable");
        const file = await realpath(path.join(base, rel)).catch(() =>
          fail(404, "Introuvable"),
        );
        if (!file.startsWith((await realpath(base)) + path.sep))
          fail(404, "Introuvable");
        const bytes = await readFile(file);
        res.writeHead(200, {
          "Content-Type": mime[ext],
          "Cache-Control": "no-cache",
        });
        res.end(method === "HEAD" ? undefined : bytes);
        return;
      }
      rate(req.socket.remoteAddress, 1200, 60000);
      const cookie = req.headers.cookie?.match(
        /(?:^|;\s*)labs_session=([a-f0-9]{64})(?:;|$)/,
      )?.[1];
      const user =
        cookie &&
        sql(
          "SELECT users.*,sessions.expires FROM sessions JOIN users ON users.id=sessions.uid WHERE token=? AND expires>?",
        ).get(hash(cookie), now());
      const id = user?.id;
      if (id) presence.set(id, now());
      let b = {};
      if (!["HEAD", "GET"].includes(method)) {
        if (
          req.headers["sec-fetch-site"] === "cross-site" ||
          (req.headers.origin &&
            new URL(req.headers.origin).host !== req.headers.host)
        )
          fail(403, "Origine refusée");
        if (!["DELETE"].includes(method)) {
          check(
            req.headers["content-type"]?.split(";")[0] === "application/json",
            "JSON requis",
          );
          let size = 0;
          const chunks = [];
          for await (const part of req) {
            size += part.length;
            if (size > 262144) fail(413, "Document trop volumineux");
            chunks.push(part);
          }
          try {
            b = JSON.parse(Buffer.concat(chunks).toString() || "{}");
          } catch {
            fail(400, "JSON invalide");
          }
          check(b && typeof b === "object" && !Array.isArray(b));
        }
      }
      if (p === "/api/me" && method === "GET")
        return reply({ user: user ? profile(user) : null });
      if (["/api/register", "/api/login"].includes(p) && method === "POST") {
        rate("auth" + req.socket.remoteAddress, 20, 60000);
        check(
          typeof b.username === "string" &&
            /^[\p{L}\p{N}_-]{2,32}$/u.test(b.username),
        );
        check(
          typeof b.password === "string" &&
            b.password.length >= 8 &&
            b.password.length <= 256,
        );
        let row = sql("SELECT * FROM users WHERE username=?").get(b.username);
        if (p.endsWith("register")) {
          if (row) fail(409, "Pseudo déjà utilisé");
          const salt = randomBytes(16).toString("hex"),
            key = await derivePassword(b.password, salt);
          const ins = sql(
            "INSERT OR IGNORE INTO users(username,password) VALUES(?,?)",
          ).run(b.username, salt + ":" + key.toString("hex"));
          if (!ins.changes) fail(409, "Pseudo déjà utilisé");
          row = sql("SELECT * FROM users WHERE id=?").get(ins.lastInsertRowid);
        } else {
          const [salt, key] = (
            row?.password || "0000000000000000:" + "00".repeat(64)
          ).split(":");
          if (
            !timingSafeEqual(
              await derivePassword(b.password, salt),
              Buffer.from(key, "hex"),
            ) ||
            !row
          )
            fail(401, "Identifiants invalides");
        }
        const token = randomBytes(32).toString("hex");
        sql("INSERT INTO sessions VALUES(?,?,?)").run(
          hash(token),
          row.id,
          now() + 7 * 86400000,
        );
        res.setHeader(
          "Set-Cookie",
          "labs_session=" +
            token +
            "; HttpOnly; Path=/; SameSite=Strict; Max-Age=604800" +
            (process.env.NODE_ENV === "production" ? "; Secure" : ""),
        );
        return reply({ user: profile(row) });
      }
      if (!user) fail(401, "Connexion requise");
      if (p === "/api/ice" && method === "GET") return reply({ iceServers });
      if (p === "/api/logout" && method === "POST") {
        sql("DELETE FROM sessions WHERE token=?").run(hash(cookie));
        for (const peers of members.values())
          if (peers.get(id)?.token === hash(cookie)) peers.get(id).res.end();
        presence.delete(id);
        res.setHeader(
          "Set-Cookie",
          "labs_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0",
        );
        return reply({ ok: true });
      }
      if (p === "/api/me" && method === "PATCH") {
        const v = JSON.parse(user.profile);
        for (const [k, n] of [
          ["callsign", 20],
          ["avatar", 200],
          ["bio", 500],
        ])
          if (k in b) {
            check(typeof b[k] === "string" && b[k].length <= n);
            v[k] = b[k];
          }
        if ("private" in b) {
          check(typeof b.private === "boolean");
          v.private = b.private;
        }
        if ("defaultRoom" in b) {
          channel(b.defaultRoom, id);
          v.defaultRoom = b.defaultRoom;
        }
        const username = "username" in b ? b.username : user.username;
        check(
          typeof username === "string" &&
            /^[\p{L}\p{N}_-]{2,32}$/u.test(username),
        );
        if (
          sql("SELECT id FROM users WHERE username=? AND id<>?").get(
            username,
            id,
          )
        )
          fail(409, "Pseudo déjà utilisé");
        sql("UPDATE users SET username=?,profile=? WHERE id=?").run(
          username,
          JSON.stringify(v),
          id,
        );
        return reply({ user: { ...profile(user), username, ...v } });
      }
      const history = /^\/api\/missions\/(\d+)\/versions$/.exec(p);
      if (history && method === "GET") {
        const row = sql("SELECT owner FROM objects WHERE id=? AND kind=?").get(
          +history[1],
          "missions",
        );
        if (!row || row.owner !== id) fail(404, "Introuvable");
        return reply({
          items: sql(
            "SELECT version,title,data,created FROM mission_versions WHERE mission=? ORDER BY version DESC",
          )
            .all(+history[1])
            .map((r) => ({ ...r, data: JSON.parse(r.data) })),
        });
      }
      const match = /^\/api\/(projects|missions|gallery)(?:\/(\d+))?$/.exec(p);
      if (match) {
        const kind = match[1] === "gallery" ? "projects" : match[1],
          oid = Number(match[2]) || null;
        if (oid) {
          const row = sql("SELECT * FROM objects WHERE id=? AND kind=?").get(
            oid,
            kind,
          );
          if (
            !row ||
            (row.owner !== id && (!row.public || blocked(id, row.owner)))
          )
            fail(404, "Introuvable");
          if (method === "GET") return reply({ item: object(row) });
          if (row.owner !== id) fail(403, "Action refusée");
          if (method === "DELETE") {
            sql("DELETE FROM objects WHERE id=?").run(oid);
            return reply({ ok: true });
          }
        }
        if (method === "GET") {
          const where =
            match[1] === "gallery"
              ? "public=1"
              : kind === "missions"
                ? "(owner=? OR public=1)"
                : "owner=?";
          const rows = sql(
            "SELECT * FROM objects WHERE kind=? AND " +
              where +
              " ORDER BY id DESC LIMIT 200",
          ).all(kind, ...(match[1] === "gallery" ? [] : [id]));
          return reply({
            items: rows.filter((r) => !blocked(id, r.owner)).map(object),
          });
        }
        if (
          ((!oid && method === "POST") || (oid && method === "PUT")) &&
          match[1] !== "gallery"
        ) {
          rate("obj" + id, 60, 60000);
          check(labs.includes(b.lab) && str(b.title, 100) && b.data != null);
          if (kind === "missions") {
            try {
              validateMission(b.data);
            } catch {
              fail(400, "Mission invalide");
            }
            check(b.data.lab === b.lab && b.data.title === b.title);
          }
          const data = JSON.stringify(b.data);
          const key =
            oid ||
            sql(
              "INSERT INTO objects(kind,owner,title,lab,data,public,created) VALUES(?,?,?,?,?,?,?)",
            ).run(kind, id, b.title, b.lab, data, +(b.public === true), now())
              .lastInsertRowid;
          if (oid)
            sql(
              "UPDATE objects SET title=?,lab=?,data=?,public=?,version=version+1 WHERE id=?",
            ).run(b.title, b.lab, data, +(b.public === true), oid);
          return reply({
            item: object(sql("SELECT * FROM objects WHERE id=?").get(key)),
          });
        }
      }
      if (p === "/api/results") {
        if (method === "GET")
          return reply({
            items: sql(
              "SELECT * FROM results WHERE owner=? ORDER BY id DESC LIMIT 500",
            )
              .all(id)
              .map((r) => ({ ...r, success: !!r.success })),
          });
        if (method === "POST") {
          check(
            str(b.skill, 120) &&
              typeof b.success === "boolean" &&
              typeof b.detail === "string" &&
              b.detail.length <= 2000,
          );
          sql(
            "INSERT INTO results(owner,skill,success,detail,created) VALUES(?,?,?,?,?)",
          ).run(id, b.skill, +b.success, b.detail, now());
          return reply({ ok: true });
        }
      }
      if (p === "/api/messages") {
        const room =
          method === "GET" ? u.searchParams.get("room") || "lobby" : b.room;
        channel(room, id);
        if (method === "GET")
          return reply({
            items: sql(
              "SELECT messages.*,username FROM messages JOIN users ON users.id=owner WHERE room=? ORDER BY messages.id DESC LIMIT 100",
            )
              .all(room)
              .filter((m) => !blocked(id, m.owner))
              .reverse(),
          });
        if (method === "POST") {
          rate("chat" + id, 30, 60000);
          check(str(b.text, 2000));
          sql(
            "INSERT INTO messages(owner,room,text,created) VALUES(?,?,?,?)",
          ).run(id, room, b.text, now());
          return reply({ ok: true });
        }
      }
      if (p === "/api/online" && method === "GET")
        return reply({
          items: [...presence.keys()]
            .filter((x) => !blocked(id, x))
            .map((x) => profile(sql("SELECT * FROM users WHERE id=?").get(x)))
            .filter((x) => !x.private || x.id === id),
        });
      if (p === "/api/blocks" && method === "GET")
        return reply({
          items: sql(
            "SELECT users.* FROM relations JOIN users ON users.id=target WHERE owner=? AND kind='block'",
          )
            .all(id)
            .map(profile),
        });
      if (p === "/api/friends" && method === "GET")
        return reply({
          items: sql(
            "SELECT users.* FROM relations JOIN users ON users.id=target WHERE owner=? AND kind='friend'",
          )
            .all(id)
            .filter((r) => !blocked(id, r.id))
            .map(profile),
        });
      if (["/api/friends", "/api/blocks"].includes(p) && method === "POST") {
        rate("relation" + id, 30, 60000);
        check(str(b.username, 32));
        const target = sql("SELECT id FROM users WHERE username=?").get(
          b.username,
        )?.id;
        check(target && target !== id);
        const kind = p.endsWith("blocks") ? "block" : "friend";
        if (kind === "friend" && blocked(id, target))
          fail(403, "Action refusée");
        sql("INSERT OR IGNORE INTO relations VALUES(?,?,?)").run(
          id,
          target,
          kind,
        );
        return reply({ ok: true });
      }
      if (/^\/api\/(friends|blocks)\/\d+$/.test(p) && method === "DELETE") {
        sql("DELETE FROM relations WHERE owner=? AND target=? AND kind=?").run(
          id,
          +p.split("/").pop(),
          p.includes("friends") ? "friend" : "block",
        );
        return reply({ ok: true });
      }
      if (p === "/api/reports" && method === "POST") {
        rate("report" + id, 10, 3600000);
        check(str(b.subject, 128) && str(b.text, 2000));
        sql(
          "INSERT INTO reports(owner,subject,text,created) VALUES(?,?,?,?)",
        ).run(id, b.subject, b.text, now());
        return reply({ ok: true });
      }
      if (p === "/api/stations" && method === "GET")
        return reply({
          items: [...members.entries()]
            .filter(
              ([room]) =>
                room.startsWith("radio-") && !room.startsWith("radio-dm-"),
            )
            .map(([room, m]) => ({
              room,
              count: [...m.keys()].filter((x) => !blocked(id, x)).length,
            }))
            .filter((s) => s.count),
        });
      if (p === "/api/events" && method === "GET") {
        const room = u.searchParams.get("room");
        channel(room, id);
        const peers = members.get(room) || new Map();
        check(peers.size < 32 || peers.has(id), "Salon complet");
        check(
          [...members.values()].filter((m) => m.has(id)).length < 6 ||
            peers.has(id),
          "Trop de salons",
        );
        const old = peers.get(id);
        if (old) {
          old.res.end();
          if (transmit.get(room) === id) transmit.delete(room);
        }
        res.writeHead(200, {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-store",
          "X-Accel-Buffering": "no",
        });
        peers.set(id, { res, expires: user.expires, token: hash(cookie) });
        members.set(room, peers);
        for (const peer of peers.keys())
          if (!blocked(peer, id))
            emit(
              room,
              id,
              "JOIN",
              {
                peers: [...peers.keys()].filter(
                  (x) => x !== peer && !blocked(peer, x),
                ),
              },
              peer,
            );
        res.on("close", () => {
          if (peers.get(id)?.res !== res) return;
          peers.delete(id);
          if (transmit.get(room) === id) transmit.delete(room);
          emit(room, id, "LEAVE", {});
          if (!peers.size) members.delete(room);
        });
        return;
      }
      if (p === "/api/event" && method === "POST") {
        const { room, type, data, to } = b;
        channel(room, id);
        const peers = members.get(room),
          self = peers?.get(id);
        if (!self || self.token !== hash(cookie))
          fail(403, "Rejoignez le salon");
        rate("event" + id, 300, 10000);
        check(data && typeof data === "object");
        if (type === "KEY") {
          check(
            typeof data.down === "boolean" &&
              Number.isFinite(data.wpm) &&
              data.wpm >= 5 &&
              data.wpm <= 80,
          );
          if (data.down) {
            check(!self.down);
            self.down = now();
            self.gap = self.last ? self.down - self.last : 0;
            self.wpm = data.wpm;
          } else {
            check(self.down);
            const duration = now() - self.down;
            self.down = 0;
            self.last = now();
            if (duration <= 5000)
              emit(room, id, "SYMBOL", {
                symbol: duration >= 2400 / self.wpm ? "-" : ".",
                gapMs: self.gap,
                wpm: self.wpm,
              });
          }
        } else if (type === "PTT") {
          check(typeof data.down === "boolean");
          if (data.down && transmit.has(room) && transmit.get(room) !== id)
            fail(409, "Fréquence occupée");
          if (data.down) transmit.set(room, id);
          else if (transmit.get(room) === id) transmit.delete(room);
        } else if (type === "SIGNAL") {
          check(
            Number.isSafeInteger(to) &&
              peers.has(to) &&
              !blocked(id, to) &&
              JSON.stringify(data).length < 65536,
          );
        } else fail(400, "Événement inconnu");
        emit(room, id, type, data, type === "SIGNAL" ? to : undefined);
        return reply({ ok: true });
      }
      fail(404, "Introuvable");
    } catch (e) {
      if (!res.headersSent)
        reply(
          { error: Number.isInteger(e.code) ? e.message : "Erreur interne" },
          Number.isInteger(e.code) ? e.code : 500,
        );
      else res.end();
    }
  });
  server.on("close", () => {
    clearInterval(cleanup);
    db.close();
  });
  return server;
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const server = await createServer();
  server.listen(
    Number(process.env.PORT || 3000),
    process.env.HOST || "127.0.0.1",
    () => console.log("LABS écoute sur", server.address()),
  );
}
