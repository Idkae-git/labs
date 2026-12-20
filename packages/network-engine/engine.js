export const devices = [
  "PC",
  "Serveur",
  "Switch",
  "Routeur",
  "Pare-feu",
  "Point Wi-Fi",
  "Switch L3",
];
export function initial() {
  return {
    nodes: [
      node(1, "PC", 15, 45),
      node(2, "Switch", 49, 24),
      node(3, "Serveur", 78, 50),
    ],
    links: [
      [1, 2],
      [2, 3],
    ],
  };
}
export function node(id, type, x = 45, y = 65) {
  return {
    id,
    type,
    name: type + "-" + id,
    x,
    y,
    ip: "192.168.1." + id,
    prefix: 24,
    vlan: 1,
    up: true,
    gateway: "",
  };
}
export function ipNumber(ip) {
  const parts = String(ip).split(".");
  if (parts.length !== 4 || parts.some((p) => !/^\d{1,3}$/.test(p) || +p > 255))
    throw Error("Adresse IPv4 invalide");
  return parts.reduce((v, p) => v * 256 + Number(p), 0);
}
export function valid(s) {
  if (
    !s ||
    !Array.isArray(s.nodes) ||
    s.nodes.length > 80 ||
    !Array.isArray(s.links) ||
    s.links.length > 320
  )
    throw Error("Topologie invalide");
  const ids = new Set();
  for (const n of s.nodes) {
    if (
      !n ||
      !Number.isSafeInteger(n.id) ||
      ids.has(n.id) ||
      !devices.includes(n.type) ||
      typeof n.name !== "string" ||
      n.name.length > 48 ||
      ![n.x, n.y].every((v) => Number.isFinite(v) && v >= 0 && v <= 100) ||
      typeof n.up !== "boolean" ||
      !Number.isInteger(n.vlan) ||
      n.vlan < 1 ||
      n.vlan > 4094 ||
      !Number.isInteger(n.prefix) ||
      n.prefix < 0 ||
      n.prefix > 32
    )
      throw Error("Équipement invalide");
    if (n.secondary) {
      if (
        !["Routeur", "Switch L3"].includes(n.type) ||
        !Number.isInteger(n.secondary.prefix) ||
        n.secondary.prefix < 0 ||
        n.secondary.prefix > 32 ||
        !Number.isInteger(n.secondary.vlan) ||
        n.secondary.vlan < 1 ||
        n.secondary.vlan > 4094
      )
        throw Error("Interface secondaire invalide");
      ipNumber(n.secondary.ip);
    }
    if (
      n.pool &&
      (!Array.isArray(n.pool) ||
        n.pool.length !== 2 ||
        n.pool.some((v) => !Number.isInteger(v) || v < 0 || v > 4294967295) ||
        n.pool[1] < n.pool[0] ||
        n.pool[1] - n.pool[0] > 254)
    )
      throw Error("Plage DHCP invalide");
    if (n.routes) {
      if (!Array.isArray(n.routes) || n.routes.length > 32)
        throw Error("Routes invalides");
      for (const r of n.routes) {
        parsePrefix(r.ip + "/" + r.prefix);
        ipNumber(r.via);
      }
    }
    if (n.dnsServer) ipNumber(n.dnsServer);
    if (n.records) {
      if (Object.keys(n.records).length > 128) throw Error("Trop de noms");
      for (const [k, v] of Object.entries(n.records)) {
        nameRecord(k);
        ipNumber(v);
      }
    }
    ipNumber(n.ip);
    if (n.gateway) ipNumber(n.gateway);
    ids.add(n.id);
  }
  for (const l of s.links)
    if (
      !Array.isArray(l) ||
      l.length !== 2 ||
      l[0] === l[1] ||
      l.some((id) => !ids.has(id))
    )
      throw Error("Lien invalide");
  return s;
}
const bridges = ["Switch", "Switch L3", "Point Wi-Fi"];
const interfaces = (n) => (n.secondary ? [n, n.secondary] : [n]);
const local = (iface, ip) =>
  Math.floor(ipNumber(iface.ip) / 2 ** (32 - iface.prefix)) ===
  Math.floor(ipNumber(ip) / 2 ** (32 - iface.prefix));
function layer2(s, start, end, vlan) {
  const queue = [[start]],
    seen = new Set([start]);
  for (const path of queue) {
    const last = path.at(-1);
    if (last === end) return path;
    for (const link of s.links) {
      if (!link.includes(last)) continue;
      const id = link[link[0] === last ? 1 : 0],
        n = s.nodes.find((d) => d.id === id);
      if (seen.has(id) || !n.up || !interfaces(n).some((p) => p.vlan === vlan))
        continue;
      if (id !== end && (!bridges.includes(n.type) || n.secondary)) continue;
      seen.add(id);
      queue.push([...path, id]);
    }
  }
  return null;
}
function addressOwner(s, ip) {
  const owners = s.nodes.filter(
    (n) => n.up && interfaces(n).some((p) => p.ip === ip),
  );
  if (owners.length > 1) throw Error("Conflit d’adresse IPv4");
  if (!owners.length)
    throw Error("Destination absente ou interface désactivée");
  return owners[0];
}
function forward(s, src, ip) {
  let current = src;
  const path = [current.id],
    seen = new Set();
  const dst = addressOwner(s, ip);
  while (current.id !== dst.id) {
    if (seen.has(current.id)) throw Error("Boucle de routage");
    seen.add(current.id);
    const ports = interfaces(current);
    let target = ip,
      port = ports.find((p) => local(p, ip));
    if (!port) {
      const best = (current.routes ?? [])
        .filter((r) => local(r, ip))
        .sort((a, b) => b.prefix - a.prefix)[0];
      target = best?.via ?? current.gateway;
      if (!target) throw Error("Aucune route vers ce sous-réseau");
      port = ports.find((p) => local(p, target));
      if (!port) throw Error("Prochain saut hors du réseau local");
    }
    const next = addressOwner(s, target),
      destinationPort = interfaces(next).find((p) => p.ip === target);
    if (destinationPort.vlan !== port.vlan)
      throw Error("Trame perdue • VLAN distincts");
    const segment = layer2(s, current.id, next.id, port.vlan);
    if (!segment) throw Error("Trame perdue • vérifier les liens et les VLAN");
    if (next !== dst && !["Routeur", "Switch L3"].includes(next.type))
      throw Error("Le prochain saut ne route pas");
    path.push(...segment.slice(1));
    current = next;
  }
  return path;
}
export function ping(s, id, ip) {
  try {
    ipNumber(ip);
    const src = s.nodes.find((n) => n.id === id);
    if (!src?.up) throw Error("Interface source désactivée");
    const path = forward(s, src, ip);
    forward(s, addressOwner(s, ip), src.ip);
    return {
      ok: true,
      path,
      detail: path.map((i) => s.nodes.find((n) => n.id === i).name).join(" → "),
    };
  } catch (e) {
    return { ok: false, detail: e.message };
  }
}
function parsePrefix(text) {
  const [ip, prefix] = text.split("/");
  ipNumber(ip);
  if (!/^\d+$/.test(prefix) || +prefix > 32) throw Error("Préfixe invalide");
  return { ip, prefix: +prefix };
}
function nameRecord(name) {
  if (!/^[a-z0-9][a-z0-9.-]{0,62}$/i.test(name))
    throw Error("Nom DNS invalide");
  return name.toLowerCase();
}
function resolveHost(s, n, host) {
  if (/^[\d.]+$/.test(host)) return host;
  const key = nameRecord(host);
  if (!n.dnsServer || !ping(s, n.id, n.dnsServer).ok)
    throw Error("Serveur DNS inaccessible");
  const server = addressOwner(s, n.dnsServer);
  if (!Object.hasOwn(server.records ?? {}, key)) throw Error("Nom DNS inconnu");
  return server.records[key];
}
export function command(s, id, line) {
  const n = s.nodes.find((n) => n.id === id),
    a = line.trim().split(/\s+/),
    v = a.at(-1);
  if (!n) throw Error("Sélectionnez un équipement");
  if (["ping", "traceroute"].includes(a[0])) {
    const r = ping(s, id, resolveHost(s, n, v));
    s.trace = {
      path: r.path ?? [],
      source: n.ip,
      destination: v,
      protocol: a[0],
      ok: r.ok,
      detail: r.detail,
    };
    if (r.ok) {
      const path = r.path.map((i) => s.nodes.find((n) => n.id === i));
      const mac = (n) =>
        "02:00:" +
        (n.id >>> 0).toString(16).padStart(8, "0").match(/../g).join(":");
      const neighbor =
        [...path.slice(1)].find(
          (d) => !bridges.includes(d.type) || d.secondary,
        ) || path.at(-1);
      n.arp = Object.fromEntries([
        ...Object.entries(n.arp ?? {}).slice(-63),
        [
          n.gateway && neighbor.secondary ? n.gateway : neighbor.ip,
          mac(neighbor),
        ],
      ]);
      for (let i = 1; i < path.length - 1; i++) {
        const sw = path[i];
        if (bridges.includes(sw.type) && !sw.secondary)
          sw.mac = Object.fromEntries([
            ...Object.entries(sw.mac ?? {}).slice(-63),
            [mac(n), path[i - 1].id],
            [mac(path.at(-1)), path[i + 1].id],
          ]);
      }
      return a[0] === "ping" ? "Écho ICMP reçu • " + r.detail : r.detail;
    }
    return r.detail;
  }
  if (line === "show arp") return JSON.stringify(n.arp ?? {}, null, 2);
  if (line === "show mac address-table")
    return JSON.stringify(n.mac ?? {}, null, 2);
  if (line === "show running-config" || line === "show interfaces")
    return JSON.stringify(n, null, 2);
  if (line === "show vlan") return "VLAN " + n.vlan;
  if (line === "show ip route")
    return [
      ...interfaces(n).map(
        (p) => p.ip + "/" + p.prefix + " • directement connecté",
      ),
      ...(n.routes ?? []).map((r) => r.ip + "/" + r.prefix + " via " + r.via),
    ].join("\n");
  if (a[0] === "nslookup" && a.length === 2) return resolveHost(s, n, v);
  if (a[0] === "dns-server" && a.length === 2) {
    ipNumber(v);
    n.dnsServer = v;
    return "Résolveur configuré";
  }
  if (a[0] === "dns-record" && a.length === 3 && n.type === "Serveur") {
    ipNumber(v);
    const key = nameRecord(a[1]);
    if (
      !Object.hasOwn(n.records ?? {}, key) &&
      Object.keys(n.records ?? {}).length >= 128
    )
      throw Error("Table DNS pleine");
    n.records = { ...n.records, [key]: v };
    return "Enregistrement A configuré";
  }
  if (
    a[0] === "ip" &&
    a[1] === "route" &&
    a.length === 4 &&
    ["Routeur", "Switch L3"].includes(n.type)
  ) {
    const route = { ...parsePrefix(a[2]), via: v };
    ipNumber(v);
    n.routes = [
      ...(n.routes ?? [])
        .filter((r) => r.ip !== route.ip || r.prefix !== route.prefix)
        .slice(-31),
      route,
    ];
    return "Route statique installée";
  }
  if (a[0] === "dhcp-pool" && a.length === 3 && n.type === "Serveur") {
    const lo = ipNumber(a[1]),
      hi = ipNumber(v);
    if (lo > hi || hi - lo > 254 || !local(n, a[1]) || !local(n, v))
      throw Error("Plage invalide ou hors du sous-réseau");
    n.pool = [lo, hi];
    return "Plage DHCP activée";
  }
  if (line === "dhcp renew") {
    if (!n.up) throw Error("Interface désactivée");
    const server = s.nodes.find(
      (d) =>
        d.type === "Serveur" &&
        d.up &&
        d.pool &&
        d.vlan === n.vlan &&
        layer2(s, n.id, d.id, n.vlan),
    );
    if (!server) throw Error("Aucun serveur DHCP sur ce VLAN");
    for (let addr = server.pool[0]; addr <= server.pool[1]; addr++) {
      const ip = [24, 16, 8, 0].map((bits) => (addr >>> bits) & 255).join(".");
      if (
        !s.nodes.some((d) => d !== n && interfaces(d).some((p) => p.ip === ip))
      ) {
        Object.assign(n, {
          ip,
          prefix: server.prefix,
          gateway: server.gateway,
          dnsServer: server.ip,
        });
        return "Adresse attribuée • " + ip;
      }
    }
    throw Error("Plage DHCP épuisée");
  }
  if (line === "shutdown" || line === "no shutdown")
    n.up = line === "no shutdown";
  else if (a[0] === "gateway" && a.length === 2) {
    ipNumber(v);
    n.gateway = v;
  } else if (
    a[0] === "secondary" &&
    a.length === 3 &&
    ["Routeur", "Switch L3"].includes(n.type)
  ) {
    const [ip, p] = a[1].split("/");
    ipNumber(ip);
    if (!/^\d+$/.test(p) || +p > 32 || !/^\d+$/.test(v) || +v < 1 || +v > 4094)
      throw Error("Utiliser secondary IP/PRÉFIXE VLAN");
    n.secondary = { ip, prefix: +p, vlan: +v };
  } else if (a[0] === "hostname" && a.length === 2 && v.length <= 48)
    n.name = v;
  else if (
    (a[0] === "vlan" || line.startsWith("switchport access vlan ")) &&
    /^\d+$/.test(v) &&
    +v >= 1 &&
    +v <= 4094
  )
    n.vlan = +v;
  else if (line.startsWith("ip address ")) {
    const [ip, prefix = "24"] = v.split("/");
    ipNumber(ip);
    if (!/^\d+$/.test(prefix) || +prefix > 32) throw Error("Préfixe invalide");
    Object.assign(n, { ip, prefix: +prefix });
  } else throw Error("Commande inconnue ou paramètre invalide");
  return "Configuration appliquée";
}
