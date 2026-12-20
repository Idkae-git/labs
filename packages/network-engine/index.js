import { initial, node, devices, valid, command, ping } from "./engine.js";
export function mount(root, context) {
  let s = structuredClone(context.project ?? initial()),
    selected = s.nodes?.[0]?.id,
    undo = [],
    redo = [],
    wire = null,
    mission = false;
  try {
    valid(s);
  } catch {
    s = initial();
    selected = 1;
  }
  root.innerHTML = `<section class="network-work"><style>.network-work{--accent:#69e8cb}.network-work button,.network-work select,.network-work input{margin:3px;padding:.5em}.network-map{position:relative;height:clamp(240px,38vh,450px);overflow:hidden;background-color:#0d2525;background-image:radial-gradient(#335755 1px,transparent 1px);background-size:17px 17px;border-radius:12px}.network-map svg{position:absolute;width:100%;height:100%}.network-map button{position:absolute;transform:translate(-50%,-50%);max-width:28%;overflow:hidden;touch-action:none;background:#173b39;color:white;border:1px solid #578b83;border-radius:6px}.network-map button[aria-pressed=true]{outline:2px solid #7cf5d4}.network-work pre{white-space:pre-wrap;max-height:14em;overflow:auto}</style><h2>Atelier de topologie</h2><p>Déplacez les stations, reliez leurs interfaces et suivez le trajet d’une trame.</p><div class="network-map" aria-label="Topologie"></div><div class="tools"></div><output class="trace"></output><h3>Terminal virtuel</h3><form><label>Commande <input name="line" placeholder="show interfaces" maxlength="160" required></label><button>Exécuter</button></form><details><summary>Référence des commandes</summary><p>show interfaces · show running-config · show vlan · show arp · show mac address-table · show ip route · ip route RÉSEAU/PRÉFIXE PROCHAIN_SAUT · dhcp-pool DÉBUT FIN (serveur) · dhcp renew · dns-record NOM IP (serveur) · dns-server IP · nslookup NOM · ping IP · traceroute IP · hostname NOM · vlan ID · ip address IP/PRÉFIXE · gateway IP · secondary IP/PRÉFIXE VLAN (routeur) · shutdown · no shutdown</p></details><pre aria-live="polite"></pre></section>`;
  const map = root.querySelector(".network-map"),
    tools = root.querySelector(".tools"),
    log = root.querySelector("pre");
  function snap() {
    undo.push(structuredClone(s));
    undo = undo.slice(-60);
    redo = [];
  }
  function report(line) {
    log.textContent = (line + "\n" + log.textContent).slice(0, 6000);
  }
  function draw() {
    map.replaceChildren();
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    map.append(svg);
    for (const [a, b] of s.links) {
      const l = document.createElementNS(svg.namespaceURI, "line");
      [a, b].forEach((id, i) => {
        const n = s.nodes.find((v) => v.id === id);
        l.setAttribute("x" + (i + 1), n.x + "%");
        l.setAttribute("y" + (i + 1), n.y + "%");
      });
      l.setAttribute("stroke", "#65c7b9");
      l.setAttribute("stroke-width", 2);
      svg.append(l);
    }
    const trace = s.trace,
      caption = root.querySelector(".trace");
    caption.textContent = trace
      ? trace.source + " → " + trace.destination + " • " + trace.detail
      : "";
    if (trace?.ok && Array.isArray(trace.path) && trace.path.length > 1) {
      const points = trace.path.map((id) => s.nodes.find((n) => n.id === id));
      if (points.every(Boolean)) {
        const dot = document.createElementNS(svg.namespaceURI, "circle");
        dot.setAttribute("r", 5);
        dot.setAttribute("fill", "#ffe6a3");
        for (const [attr, key] of [
          ["cx", "x"],
          ["cy", "y"],
        ]) {
          const motion = document.createElementNS(svg.namespaceURI, "animate");
          motion.setAttribute("attributeName", attr);
          motion.setAttribute(
            "values",
            points.map((n) => n[key] + "%").join(";"),
          );
          motion.setAttribute("dur", "1.6s");
          motion.setAttribute("fill", "freeze");
          dot.append(motion);
        }
        svg.append(dot);
      }
    }
    for (const n of s.nodes) {
      const el = document.createElement("button");
      el.textContent = (n.up ? "● " : "○ ") + n.name;
      el.style.left = n.x + "%";
      el.style.top = n.y + "%";
      el.setAttribute("aria-pressed", String(selected === n.id));
      map.append(el);
      let start;
      el.onpointerdown = (e) => {
        start = [e.clientX, e.clientY];
        el.setPointerCapture(e.pointerId);
      };
      el.onpointerup = (e) => {
        if (
          start &&
          Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5
        ) {
          snap();
          const r = map.getBoundingClientRect();
          n.x = Math.min(
            90,
            Math.max(10, (100 * (e.clientX - r.left)) / r.width),
          );
          n.y = Math.min(
            92,
            Math.max(8, (100 * (e.clientY - r.top)) / r.height),
          );
          selected = n.id;
          draw();
        }
        start = null;
      };
      el.onclick = () => {
        selected = n.id;
        if (wire !== null && wire !== selected) {
          if (
            !s.links.some((l) => l.includes(wire) && l.includes(selected)) &&
            s.links.length < 320
          ) {
            snap();
            s.links.push([wire, selected]);
          }
          wire = null;
        }
        draw();
      };
    }
  }
  const type = document.createElement("select");
  type.ariaLabel = "Type d’équipement";
  for (const t of devices) type.add(new Option(t, t));
  tools.append(type);
  function btn(label, fn) {
    const b = document.createElement("button");
    b.textContent = label;
    b.onclick = async () => {
      try {
        await fn();
        draw();
      } catch (e) {
        report(e.message);
      }
    };
    tools.append(b);
  }
  btn("Ajouter", () => {
    if (s.nodes.length >= 80) throw Error("Limite de 80 équipements");
    snap();
    selected = Math.max(0, ...s.nodes.map((n) => n.id)) + 1;
    s.nodes.push(node(selected, type.value));
  });
  btn("Relier", () => {
    wire = selected;
    report("Choisissez la seconde station.");
  });
  btn("Supprimer", () => {
    snap();
    s.nodes = s.nodes.filter((n) => n.id !== selected);
    s.links = s.links.filter((l) => !l.includes(selected));
    selected = s.nodes[0]?.id;
    wire = null;
  });
  btn("Annuler", () => {
    if (undo.length) {
      redo.push(s);
      s = undo.pop();
      selected = s.nodes[0]?.id;
      wire = null;
    }
  });
  btn("Rétablir", () => {
    if (redo.length) {
      undo.push(s);
      s = redo.pop();
      selected = s.nodes[0]?.id;
      wire = null;
    }
  });
  btn("Dupliquer", () => {
    const n = s.nodes.find((n) => n.id === selected);
    if (!n || s.nodes.length >= 80) throw Error("Duplication impossible");
    const id = Math.max(...s.nodes.map((v) => v.id)) + 1;
    const copy = {
      ...structuredClone(n),
      id,
      name: n.name.slice(0, 40) + " copie",
      x: Math.min(90, n.x + 5),
      y: Math.min(92, n.y + 7),
    };
    snap();
    s.nodes.push(copy);
    selected = id;
  });
  btn("Détacher les liens", () => {
    snap();
    s.links = s.links.filter((l) => !l.includes(selected));
  });
  btn("Exporter", () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(s, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "topologie.labs.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  });
  const file = document.createElement("input");
  file.type = "file";
  file.accept = ".json";
  file.hidden = true;
  tools.append(file);
  file.onchange = async () => {
    try {
      const f = file.files[0];
      if (!f) return;
      if (f.size > 100000) throw Error("Fichier trop grand");
      const data = valid(JSON.parse(await f.text()));
      snap();
      s = data;
      selected = s.nodes[0]?.id;
      mission = false;
      wire = null;
      draw();
      report("Topologie importée");
    } catch (e) {
      report(e.message);
    } finally {
      file.value = "";
    }
  };
  btn("Importer", () => file.click());
  btn("Sauvegarder", async () => {
    await context.save(structuredClone(s));
    report("Topologie sauvegardée");
  });
  const missions = [
    {
      label: "Débutant • lien coupé",
      hint: "Inspectez l’état du switch puis utilisez no shutdown.",
      setup: (state) => {
        state.nodes[1].up = false;
      },
    },
    {
      label: "Intermédiaire • VLAN isolé",
      hint: "Comparez le VLAN du serveur avec celui du PC.",
      setup: (state) => {
        state.nodes[2].vlan = 2;
      },
    },
    {
      label: "Avancé • passerelles",
      hint: "Utilisez gateway sur chaque hôte avec l’interface de son sous-réseau.",
      setup: (state) => {
        const [pc, r, dst] = state.nodes;
        r.type = "Routeur";
        r.name = "R-2";
        r.secondary = { ip: "10.0.0.1", prefix: 24, vlan: 2 };
        dst.ip = "10.0.0.10";
        dst.vlan = 2;
        pc.gateway = "192.168.1.99";
      },
    },
  ];
  const level = document.createElement("select");
  level.ariaLabel = "Scénario réseau";
  missions.forEach((m, i) => level.add(new Option(m.label, i)));
  level.value = 1;
  tools.append(level);
  btn("Démarrer la mission", () => {
    snap();
    s = initial();
    mission = missions[+level.value];
    mission.setup(s);
    selected = 1;
    report(
      "Rétablissez le ping de PC-1 vers Serveur-3 en passant par " +
        s.nodes[1].name +
        ".",
    );
  });
  btn("Indice", () => {
    if (!mission) throw Error("Démarrez une mission");
    report(mission.hint);
  });
  btn("Vérifier la liaison", () => {
    if (!mission) throw Error("Démarrez une mission");
    const r = ping(s, 1, mission === missions[2] ? "10.0.0.10" : "192.168.1.3");
    if (!r.path?.includes(2) || r.path.at(-1) !== 3) {
      r.ok = false;
      r.detail = "Le trajet doit relier PC-1 à Serveur-3 par Switch-2.";
    }
    context.record(
      mission === missions[1] ? "Isolation VLAN" : mission.label,
      r.ok,
      r.detail,
    );
    report(r.detail);
  });
  root.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    const input = e.target.elements.line;
    try {
      snap();
      report(command(s, selected, input.value.trim()));
      draw();
    } catch (err) {
      report(err.message);
    }
    input.value = "";
  };
  draw();
}
