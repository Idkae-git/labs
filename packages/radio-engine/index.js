import { frequency, modes, reception, nato } from "./engine.js";
import { station } from "../morse-engine/station.js";
export function mount(root, context) {
  root.innerHTML = `<link rel="stylesheet" href="/packages/morse-engine/station.css"><section class="rx-work"><small>RÉCEPTEUR VIRTUEL</small><h2>Console radio</h2><div class="vfo"><output data-k="display"></output> MHz <strong data-k="indicator">RX</strong></div><label>VFO (MHz) <input data-k="freq" type="number" step=".001" min=".1" max="999.999"></label> <button data-k="lower" aria-label="Diminuer de 1 kHz">−1 kHz</button> <button data-k="higher" aria-label="Augmenter de 1 kHz">+1 kHz</button> <label>Mode <select data-k="mode">${modes.map((m) => "<option>" + m + "</option>")}</select></label><p><label>Volume <input type="range" min="0" max="100" data-k="vol"></label> <label>Squelch <input type="range" min="0" max="100" data-k="sq"></label></p><p><meter data-k="meter" min="0" max="100"></meter> <output data-k="level"></output></p><canvas data-k="scope" width="640" height="70" aria-label="Spectre audio de la balise"></canvas><button data-k="monitor">Écouter la balise simulée</button> <button data-k="memory">Mémoriser</button> <select data-k="mem" aria-label="Mémoires"><option value="">Rappeler une fréquence</option></select><p data-k="modeHelp"></p><h3>Communications</h3><label>Correspondant privé (identifiant facultatif) <input data-k="peer" type="number" min="1"></label> <button data-k="join">Accorder la station en ligne</button> <button data-k="scan">Balayer les fréquences actives</button> <button data-k="ptt" style="touch-action:none">Maintenir pour parler</button> <button data-k="cw">Manipulateur CW</button><p data-k="stations"></p><div data-k="streams"></div><h3>Recherche de balise</h3><p data-k="brief">Accordez le VFO autour de 145,500 MHz pour obtenir un signal de 100 %. Le squelch coupe les signaux sous le seuil choisi.</p><label>Scénario <select data-k="exercise"><option value="1">Découverte · balise fixe</option><option value="2">Pratique · recherche libre</option><option value="3">Avancé · veille sélective</option></select></label> <button data-k="reset">Initialiser</button> <button data-k="check">Mesurer le résultat</button><details><summary>Alphabet phonétique OTAN</summary><p>${nato.map((s, i) => String.fromCharCode(65 + i) + " · " + s).join(" / ")}</p></details><p><button data-k="save">Sauvegarder la station</button></p><output role="status" data-k="status"></output></section>`;
  const q = (k) => root.querySelector('[data-k="' + k + '"]'),
    tell = (s) => (q("status").textContent = s);
  const act = (k, f) =>
    (q(k).onclick = () =>
      Promise.resolve()
        .then(f)
        .catch((e) => tell(e.message)));
  const p = context.project ?? {};
  q("freq").value = p.frequency ?? 145.49;
  q("mode").value = modes.includes(p.mode) ? p.mode : "FM";
  q("vol").value = p.volume ?? 40;
  q("sq").value = p.squelch ?? 20;
  const freq = () => frequency(q("freq").value),
    mode = () => q("mode").value,
    room = () => {
      const other = Number(q("peer").value);
      if (other === Number(context.user?.id))
        throw Error("Choisissez un autre correspondant");
      const prefix = other
        ? "radio-dm-" +
          [other, Number(context.user.id)].sort((a, b) => a - b).join("-") +
          "-"
        : "radio-";
      return prefix + Math.round(freq() * 1000) + "-" + mode().toLowerCase();
    };
  let carrier = 145.5,
    scenario = 1,
    voice,
    rawMic,
    frame = 0,
    analyser,
    audio,
    osc,
    filter,
    gain,
    noiseGain,
    link,
    stream,
    held = false,
    tx = false,
    activeRoom,
    scan = 0,
    epoch = 0,
    iceServers = [];
  const labels = new Map(),
    peers = new Set(),
    connections = new Map(),
    memory = new Set();
  function remember(f) {
    if (memory.has(f)) return;
    memory.add(f);
    q("mem").add(new Option(f.toFixed(3) + " MHz", f));
  }
  for (const f of p.memories ?? []) remember(frequency(f));
  function redraw() {
    const f = freq(),
      { level, open } = reception(f, carrier, +q("sq").value);
    q("display").textContent = f.toFixed(3).replace(".", ",");
    q("modeHelp").textContent =
      {
        FM: "FM · voix à bande large.",
        AM: "AM · bande vocale réduite.",
        USB: "USB · graves atténués.",
        LSB: "LSB · aigus atténués.",
        CW: "CW · télégraphie à tonalité fixe.",
      }[mode()] + " Traitement acoustique pédagogique.";
    q("meter").value = level;
    q("level").textContent =
      level + " % · " + (open ? "réception" : "silencieux");
    if (osc) {
      osc.type = mode() === "FM" || mode() === "CW" ? "sine" : "triangle";
      osc.frequency.value = { FM: 740, AM: 620, USB: 1020, LSB: 440, CW: 650 }[
        mode()
      ];
      filter.frequency.value = mode() === "AM" ? 1300 : 2800;
      gain.gain.value = open ? +q("vol").value * 0.001 : 0;
      noiseGain.gain.value = open ? (1 - level / 100) * 0.3 : 0;
    }
    for (const el of q("streams").children) el.volume = +q("vol").value / 100;
  }
  function drop(id) {
    const c = connections.get(id);
    if (c) {
      c.pc.close();
      c.audio?.remove();
      connections.delete(id);
    }
  }
  function end() {
    held = false;
    epoch++;
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    rawMic?.getTracks().forEach((t) => t.stop());
    rawMic = null;
    voice?.close();
    voice = null;
    if (tx) {
      tx = false;
      link?.send("PTT", { down: false }).catch(() => {});
      for (const id of connections.keys()) drop(id);
    }
    q("indicator").textContent = "RX";
  }
  function leave() {
    end();
    link?.close();
    link = null;
    activeRoom = null;
    peers.clear();
    q("stations").textContent = "";
    for (const id of connections.keys()) drop(id);
  }
  function peer(id) {
    drop(id);
    const pc = new RTCPeerConnection({ iceServers }),
      c = { pc, pending: [] };
    connections.set(id, c);
    pc.onicecandidate = (e) => {
      if (e.candidate)
        link
          ?.send("SIGNAL", { candidate: e.candidate.toJSON() }, id)
          .catch((e) => tell(e.message));
    };
    pc.ontrack = (e) => {
      const el = document.createElement("audio");
      el.autoplay = true;
      el.controls = true;
      el.srcObject = e.streams[0];
      el.volume = +q("vol").value / 100;
      q("streams").append(el);
      c.audio = el;
    };
    return c;
  }
  async function offer(id) {
    if (!stream || connections.has(id)) return;
    const { pc } = peer(id);
    stream.getTracks().forEach((t) => pc.addTrack(t, stream));
    await pc.setLocalDescription(await pc.createOffer());
    await link.send("SIGNAL", { sdp: pc.localDescription.toJSON() }, id);
  }
  function showPeers() {
    q("stations").textContent = peers.size
      ? "Stations sur la fréquence · " +
        [...peers].map((id) => labels.get(id) || "#" + id).join(", ")
      : "Vous êtes seul sur la fréquence.";
  }
  async function event(e) {
    const id = Number(e.from),
      d = e.data ?? {};
    if (e.type === "JOIN") {
      for (const pid of [...(d.peers ?? []), id])
        if (Number(pid) > 0 && Number(pid) !== Number(context.user.id)) {
          peers.add(Number(pid));
          if (tx) await offer(Number(pid));
        }
      showPeers();
    } else if (e.type === "LEAVE") {
      peers.delete(id);
      drop(id);
      showPeers();
    } else if (e.type === "PTT" && id !== Number(context.user.id)) {
      q("indicator").textContent = d.down
        ? "RX · " + (labels.get(id) || id)
        : "RX";
      if (!d.down) drop(id);
    } else if (e.type === "SIGNAL") {
      let c = connections.get(id) ?? peer(id);
      if (d.sdp) {
        await c.pc.setRemoteDescription(d.sdp);
        for (const candidate of c.pending.splice(0))
          await c.pc.addIceCandidate(candidate);
        if (d.sdp.type === "offer") {
          await c.pc.setLocalDescription(await c.pc.createAnswer());
          await link.send(
            "SIGNAL",
            { sdp: c.pc.localDescription.toJSON() },
            id,
          );
        }
      } else if (d.candidate) {
        if (c.pc.remoteDescription) await c.pc.addIceCandidate(d.candidate);
        else c.pending.push(d.candidate);
      }
    }
  }
  async function press() {
    if (held) return;
    if (!link || activeRoom !== room())
      return tell("Accordez d’abord la station en ligne.");
    if (mode() === "CW") return tell("Ouvrez le manipulateur CW.");
    held = true;
    const ticket = ++epoch;
    try {
      const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (ticket !== epoch) {
        mic.getTracks().forEach((t) => t.stop());
        return;
      }
      rawMic = mic;
      voice = new AudioContext();
      const source = voice.createMediaStreamSource(mic),
        band = voice.createBiquadFilter(),
        dest = voice.createMediaStreamDestination();
      band.type = mode() === "USB" ? "highpass" : "lowpass";
      band.frequency.value = { USB: 820, LSB: 1100, AM: 1900, FM: 4200 }[
        mode()
      ];
      source.connect(band).connect(dest);
      stream = dest.stream;
      await voice.resume();
      if (ticket !== epoch) return;
      const current = link;
      await current.send("PTT", { down: true });
      if (ticket !== epoch) {
        await current.send("PTT", { down: false });
        return;
      }
      tx = true;
      q("indicator").textContent = "TX";
      await Promise.all([...peers].map(offer));
    } catch (e) {
      if (ticket === epoch) {
        end();
        tell(e.message);
      }
    }
  }
  q("ptt").onpointerdown = (e) => {
    q("ptt").setPointerCapture(e.pointerId);
    press();
  };
  q("ptt").onpointerup = q("ptt").onlostpointercapture = end;
  q("ptt").onkeydown = (e) => {
    if (e.code === "Space") {
      e.preventDefault();
      press();
    }
  };
  q("ptt").onkeyup = (e) => {
    if (e.code === "Space") end();
  };
  window.addEventListener("blur", end);
  function tune() {
    leave();
    try {
      redraw();
    } catch (e) {
      tell(e.message);
    }
  }
  q("peer").oninput = q("freq").oninput = q("mode").onchange = tune;
  q("vol").oninput = q("sq").oninput = redraw;
  act("monitor", async () => {
    if (audio) {
      cancelAnimationFrame(frame);
      await audio.close();
      audio = null;
      osc = null;
      q("monitor").textContent = "Écouter la balise simulée";
      return;
    }
    audio = new AudioContext();
    osc = audio.createOscillator();
    gain = audio.createGain();
    filter = audio.createBiquadFilter();
    noiseGain = audio.createGain();
    noiseGain.connect(filter);
    const src = audio.createBufferSource(),
      buf = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const samples = buf.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    src.loop = true;
    src.buffer = buf;
    src.connect(noiseGain);
    src.start();
    analyser = audio.createAnalyser();
    analyser.fftSize = 1024;
    osc
      .connect(filter)
      .connect(gain)
      .connect(analyser)
      .connect(audio.destination);
    const bins = new Uint8Array(analyser.frequencyBinCount);
    const canvas = q("scope"),
      pen = canvas.getContext("2d");
    function paint() {
      analyser.getByteFrequencyData(bins);
      pen.clearRect(0, 0, 640, 70);
      pen.fillStyle = "#82dedb";
      for (let i = 0; i < 128; i++) {
        let h = (bins[i] * 70) / 255;
        pen.fillRect(i * 5, 70 - h, 3, h);
      }
      frame = requestAnimationFrame(paint);
    }
    paint();
    redraw();
    osc.start();
    await audio.resume();
    q("monitor").textContent = "Couper la balise";
  });
  for (const [k, d] of [
    ["lower", -0.001],
    ["higher", 0.001],
  ])
    act(k, () => {
      q("freq").value = frequency(freq() + d);
      tune();
    });
  act("reset", () => {
    scenario = Number(q("exercise").value);
    carrier =
      scenario === 1
        ? 145.5
        : frequency(145.48 + Math.floor(Math.random() * 41) / 1000);
    q("freq").value = 145.49;
    q("mode").value = "FM";
    q("sq").value = 20;
    q("brief").textContent =
      scenario === 1
        ? "Accordez la balise sur 145,500 MHz."
        : scenario === 2
          ? "Retrouvez le maximum de réception entre 145,480 et 145,520 MHz."
          : "Retrouvez le maximum entre 145,480 et 145,520 MHz en USB. Réglez le squelch pour rejeter les signaux de 60 % et accepter ceux de 80 %.";
    tune();
  });
  act("memory", () => remember(freq()));
  q("mem").onchange = () => {
    if (q("mem").value) {
      q("freq").value = q("mem").value;
      tune();
    }
  };
  act("join", async () => {
    if (!context.user)
      return tell("Connectez-vous pour rejoindre une fréquence.");
    leave();
    activeRoom = room();
    const ticket = epoch;
    try {
      const roster = await fetch("/api/online");
      if (roster.ok)
        for (const station of (await roster.json()).items)
          labels.set(station.id, station.callsign || station.username);
      const cfg = await fetch("/api/ice");
      if (cfg.ok) iceServers = (await cfg.json()).iceServers ?? [];
    } catch {}
    if (ticket !== epoch) return;
    link = station(
      activeRoom,
      (e) => event(e).catch((err) => tell(err.message)),
      tell,
    );
  });
  act("scan", async () => {
    const r = await fetch("/api/stations");
    if (!r.ok) throw Error("Connectez-vous pour balayer les fréquences.");
    const items = (await r.json()).items
      .map((x) => /^radio-(\d+)-(fm|am|usb|lsb|cw)$/.exec(x.room))
      .filter(Boolean);
    if (!items.length) return tell("Aucune station radio active.");
    const item = items[scan++ % items.length];
    q("freq").value = Number(item[1]) / 1000;
    q("mode").value = item[2].toUpperCase();
    tune();
    tell("Station trouvée · " + item[0]);
  });
  act("cw", () =>
    context.transfer("morse", { room: "cw-" + Math.round(freq() * 1000) }),
  );
  act("check", () => {
    const { level, open } = reception(freq(), carrier, +q("sq").value);
    const selective =
      scenario !== 3 ||
      (mode() === "USB" && +q("sq").value > 60 && +q("sq").value <= 80);
    const ok = level === 100 && open && selective;
    const result =
      "Signal " +
      level +
      " % · " +
      mode() +
      " · squelch " +
      q("sq").value +
      " %";
    context.record("Radio · accord du VFO", ok, result);
    tell(ok ? "Balise accordée · " + result : "À reprendre · " + result);
  });
  act("save", () =>
    context.save({
      frequency: freq(),
      mode: mode(),
      volume: +q("vol").value,
      squelch: +q("sq").value,
      memories: [...memory],
    }),
  );
  redraw();
  return () => {
    leave();
    cancelAnimationFrame(frame);
    audio?.close();
    window.removeEventListener("blur", end);
  };
}
