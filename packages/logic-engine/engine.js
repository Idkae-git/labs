export const gates = {
  AND: (a, b) => a && b,
  OR: (a, b) => a || b,
  XOR: (a, b) => a !== b,
  XNOR: (a, b) => a === b,
  NOT: (a) => !a,
  NAND: (a, b) => !(a && b),
  NOR: (a, b) => !(a || b),
  MUX: (a, b, s) => (s ? b : a),
  LED: (a) => a,
};
export function evaluate(nodes, inputs = {}, clock = 0, previous = {}) {
  if (!Array.isArray(nodes) || nodes.length > 128)
    throw Error("Circuit trop grand");
  const by = new Map(nodes.map((n) => [n.id, n])),
    state = Object.create(null),
    visiting = new Set();
  if (by.size !== nodes.length) throw Error("Identifiants dupliqués");
  function read(id) {
    if (Object.hasOwn(state, id)) return state[id];
    const n = by.get(id);
    if (!n || visiting.has(id))
      throw Error(n ? "Boucle combinatoire" : "Entrée non connectée");
    visiting.add(id);
    let value;
    if (n.type === "INPUT") value = !!inputs[id];
    else if (n.type === "CLOCK") value = clock % 2 === 1;
    else if (["RS", "D", "JK", "COUNTER"].includes(n.type))
      value = n.type === "COUNTER" ? (previous[id] ?? 0) : !!previous[id];
    else if (
      Object.hasOwn(gates, n.type) &&
      n.in?.length === gates[n.type].length
    )
      value = gates[n.type](...n.in.map(read));
    else throw Error("Composant ou nombre d’entrées invalide");
    visiting.delete(id);
    return (state[id] = value);
  }
  for (const n of nodes) read(n.id);
  const next = { ...previous };
  for (const n of nodes.filter((n) => n.type === "D")) {
    if (!n.in || n.in.length !== 2) throw Error("D attend donnée et horloge");
    const [d, c] = n.in;
    if (read(c) && !previous[n.id + "@"]) next[n.id] = read(d);
    next[n.id + "@"] = read(c);
  }
  for (const n of nodes.filter((n) =>
    ["RS", "JK", "COUNTER"].includes(n.type),
  )) {
    const arity = n.type === "JK" ? 3 : 2;
    if (n.in?.length !== arity)
      throw Error(n.type + " • nombre d’entrées invalide");
    const signals = n.in.map(read),
      key = n.id,
      old = previous[key] ?? 0;
    if (n.type === "RS") next[key] = !signals[1] && (signals[0] || !!old);
    else {
      const clk = signals.at(-1),
        edge = clk && !previous[key + "@"];
      next[key + "@"] = clk;
      if (n.type === "COUNTER")
        next[key] = signals[0] ? 0 : (old + Number(edge || false)) % 256;
      else if (edge)
        next[key] =
          signals[0] && signals[1]
            ? !old
            : signals[0] || (!signals[1] && !!old);
    }
  }
  return { state, next };
}
export function scan(rungs, inputs, memory = {}, dt = 100) {
  const m = { ...memory, ...inputs };
  if (!Array.isArray(rungs) || rungs.length > 64)
    throw Error("Programme trop long");
  for (const r of rungs) {
    if (
      !Array.isArray(r.contacts) ||
      r.contacts.length > 32 ||
      !/^\w{1,24}$/.test(r.out)
    )
      throw Error("Réseau invalide");
    const on = r.contacts.every((c) => (c.nc ? !m[c.name] : !!m[c.name]));
    switch (r.op) {
      case "CTU": {
        const k = r.out + "@edge";
        m[r.out] = (m[r.out] || 0) + (on && !m[k] ? 1 : 0);
        m[k] = on;
        break;
      }
      case "COIL":
        m[r.out] = on;
        break;
      case "SET":
        if (on) m[r.out] = true;
        break;
      case "RESET":
        if (on) m[r.out] = false;
        break;
      case "TON":
      case "TOF": {
        if (!Number.isFinite(r.ms) || r.ms < 0) throw Error("Durée invalide");
        const t = r.out + "@ms",
          running = r.op === "TON" ? on : !on;
        m[t] = running ? (m[t] || 0) + dt : 0;
        m[r.out] =
          r.op === "TON"
            ? on && m[t] >= r.ms
            : on || (!!memory[r.out] && m[t] < r.ms);
        break;
      }
      default:
        throw Error("Bobine inconnue");
    }
  }
  return m;
}
export function transition(active, rules, inputs) {
  if (!Array.isArray(rules) || rules.length > 64)
    throw Error("Transitions invalides");
  const fired = rules.filter(
    (r) =>
      r.from.length &&
      r.to.length &&
      r.from.every((s) => active.includes(s)) &&
      inputs[r.when],
  );
  return [
    ...new Set([
      ...active.filter((s) => !fired.some((r) => r.from.includes(s))),
      ...fired.flatMap((r) => r.to),
    ]),
  ];
}
export function plant(previous, outputs, dt = 100) {
  const sec = dt / 1000;
  const speed = Math.min(
    1,
    Math.max(0, previous.speed + (outputs.Moteur ? 1 : -1) * sec * 1.5),
  );
  const level = Math.min(
    100,
    Math.max(
      0,
      previous.level +
        sec * ((outputs.Pompe ? 20 : 0) - (outputs.Vanne ? 30 : 0)),
    ),
  );
  const travel = previous.position + speed * sec * 20;
  return {
    speed,
    level,
    position: travel % 100,
    count: previous.count + Math.floor(travel / 100),
  };
}
