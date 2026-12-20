import { evaluate } from "./engine.js";
const ns = "http://www.w3.org/2000/svg";
function svg(tag, attributes) {
  const el = document.createElementNS(ns, tag);
  for (const [key, value] of Object.entries(attributes))
    el.setAttribute(key, value);
  return el;
}
export function circuitDiagram(box, nodes, commit, report) {
  const canvas = svg("svg", {
    viewBox: "0 0 680 350",
    role: "group",
    "aria-label": "Schéma logique interactif",
    style:
      "display:block;width:100%;height:auto;max-height:430px;background:#1e2426;border-radius:8px;touch-action:none",
  });
  box.replaceChildren(canvas);
  if (!Array.isArray(nodes) || nodes.length > 128) return;
  const positions = new Map(
    nodes.map((n, i) => [
      n.id,
      {
        x: Number.isFinite(n.x) ? n.x : 24 + (i % 4) * 162,
        y: Number.isFinite(n.y) ? n.y : 28 + Math.floor(i / 4) * 83,
      },
    ]),
  );
  const height = Math.max(350, ...[...positions.values()].map((p) => p.y + 90));
  canvas.setAttribute("viewBox", "0 0 680 " + height);
  let armed = null;
  const hint = (msg) => {
    report.textContent = msg;
  };
  for (const n of nodes) {
    const p = positions.get(n.id);
    for (const [i, input] of (n.in ?? []).entries()) {
      const a = positions.get(input);
      if (!a) continue;
      const x = a.x + 112,
        y = a.y + 28,
        endY = p.y + 13 + i * 14;
      canvas.append(
        svg("path", {
          d: `M ${x} ${y} C ${x + 24} ${y}, ${p.x - 24} ${endY}, ${p.x} ${endY}`,
          fill: "none",
          stroke: "#c39360",
          "stroke-width": 2,
        }),
      );
    }
  }
  function pin(x, y, label, action) {
    const button = svg("circle", {
      cx: x,
      cy: y,
      r: 6,
      fill: "#fac17d",
      stroke: "#242426",
      tabindex: 0,
      role: "button",
      "aria-label": label,
      style: "cursor:crosshair",
    });
    const title = svg("title", {});
    title.textContent = label;
    button.append(title);
    button.onclick = action;
    button.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        action();
      }
    };
    canvas.append(button);
  }
  for (const n of nodes) {
    const { x, y } = positions.get(n.id);
    const g = svg("g", {
      transform: `translate(${x} ${y})`,
      style: "cursor:move",
    });
    g.append(
      svg("rect", {
        width: 112,
        height: 54,
        rx: 5,
        fill: "#303638",
        stroke: "#a39b8d",
      }),
    );
    for (const [text, dy, size, color] of [
      [n.type, 20, 11, "#fac17d"],
      [n.id, 40, 13, "#fff"],
    ]) {
      const label = svg("text", {
        x: 12,
        y: dy,
        "font-size": size,
        fill: color,
      });
      label.textContent = String(text).slice(0, 14);
      g.append(label);
    }
    canvas.append(g);
    const point = (e) =>
      new DOMPoint(e.clientX, e.clientY).matrixTransform(
        canvas.getScreenCTM().inverse(),
      );
    let start;
    g.onpointerdown = (e) => {
      start = point(e);
      g.setPointerCapture(e.pointerId);
    };
    g.onpointermove = (e) => {
      if (start) {
        const p = point(e);
        g.setAttribute(
          "transform",
          `translate(${x + p.x - start.x} ${y + p.y - start.y})`,
        );
      }
    };
    g.onpointerup = (e) => {
      if (!start) return;
      const p = point(e),
        dx = p.x - start.x,
        dy = p.y - start.y;
      start = null;
      if (Math.abs(dx) + Math.abs(dy) < 2) return;
      commit(
        nodes.map((v) =>
          v === n
            ? {
                ...v,
                x: Math.round(Math.max(8, Math.min(560, x + dx))),
                y: Math.round(Math.max(8, Math.min(height - 60, y + dy))),
              }
            : v,
        ),
      );
    };
    pin(x + 112, y + 28, "Sortie " + n.id, () => {
      armed = n.id;
      hint("Sortie " + armed + " sélectionnée. Choisissez une borne d’entrée.");
    });
    for (const [i] of (n.in ?? []).entries())
      pin(x, y + 13 + i * 14, "Entrée " + (i + 1) + " de " + n.id, () => {
        if (armed === null) {
          hint("Sélectionnez d’abord une borne de sortie.");
          return;
        }
        const next = nodes.map((v) =>
          v === n
            ? { ...v, in: v.in.map((id, j) => (i === j ? armed : id)) }
            : v,
        );
        try {
          evaluate(next);
          commit(next);
        } catch (e) {
          hint(e.message);
        }
      });
  }
}
