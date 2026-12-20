import { el, field, button, api } from "/packages/shared/dom.js";

const heading = (text) => el("h2", {}, text);

const input = (options = {}) => el("input", { required: true, ...options });
const option = (text, value) => el("option", { value }, text);
function form(label, handler, ...children) {
  const status = el("p", { role: "status" });
  const submit = el("button", { type: "submit", class: "cta" }, label);
  return el(
    "form",
    {
      onsubmit: async (ev) => {
        ev.preventDefault();
        submit.disabled = true;
        status.textContent = "";
        try {
          await handler();
        } catch (e) {
          status.textContent = e.message;
        } finally {
          submit.disabled = false;
        }
      },
    },
    ...children,
    submit,
    status,
  );
}
function action(label, fn, ctx) {
  return button(label, async (ev) => {
    const target = ev.currentTarget;
    target.disabled = true;
    try {
      await fn();
    } catch (err) {
      ctx.notify(err.message);
    } finally {
      target.disabled = false;
    }
  });
}
export async function account(root, ctx) {
  root.replaceChildren(el("h1", {}, "Compte"));
  if (!ctx.user) {
    const login = el("section"),
      mode = el(
        "select",
        {},
        option("Connexion", "login"),
        option("Inscription", "register"),
      );
    const name = input({
      autocomplete: "username",
      maxLength: 32,
      minLength: 2,
    });
    const pass = input({
      type: "password",
      minLength: 8,
      maxLength: 256,
      autocomplete: "current-password",
    });
    mode.onchange = () => {
      pass.autocomplete =
        mode.value === "login" ? "current-password" : "new-password";
    };
    login.append(
      form(
        "Continuer",
        async () => {
          await api(mode.value, "POST", {
            username: name.value.trim(),
            password: pass.value,
          });
          pass.value = "";
          await ctx.refreshUser();
        },
        field("Accès au compte", mode),
        field("Pseudo", name),
        field("Mot de passe · 8 caractères minimum", pass),
      ),
    );
    root.append(
      el(
        "div",
        { class: "bench" },
        login,
        el(
          "section",
          {},
          heading("Espace personnel"),
          el(
            "p",
            {},
            "Connectez-vous pour synchroniser vos projets, retrouver vos contacts et rejoindre les salons.",
          ),
        ),
      ),
    );
    return;
  }
  const pseudo = input({
      value: ctx.user.username,
      maxLength: 32,
      minLength: 2,
    }),
    defaultRoom = input({
      value: ctx.user.defaultRoom || "lobby",
      maxLength: 80,
    });
  const callsign = input({
      required: false,
      value: ctx.user.callsign || "",
      maxLength: 20,
    }),
    bio = el("textarea", { value: ctx.user.bio || "", maxLength: 500 });
  const avatar = input({
    required: false,
    value: ctx.user.avatar || "",
    maxLength: 8,
  });
  const privacy = input({
    type: "checkbox",
    required: false,
    checked: ctx.user.private === true,
  });
  root.append(
    el(
      "div",
      { class: "bench" },
      el(
        "section",
        {},
        heading(ctx.user.username),
        form(
          "Enregistrer le profil",
          async () => {
            await api("me", "PATCH", {
              username: pseudo.value.trim(),
              defaultRoom: defaultRoom.value.trim(),
              callsign: callsign.value,
              bio: bio.value,
              avatar: avatar.value,
              private: privacy.checked,
            });
            ctx.notify("Profil enregistré.");
            await ctx.refreshUser();
          },
          field("Pseudo", pseudo),
          field("Salon à l’ouverture", defaultRoom),
          field("Avatar · initiales ou emoji", avatar),
          field("Indicatif", callsign),
          field("Présentation", bio),
          field("Masquer ma présence publique", privacy),
        ),
      ),
      el(
        "section",
        {},
        heading("Session"),
        action(
          "Se déconnecter",
          async () => {
            await api("logout", "POST", {});
            await ctx.refreshUser();
          },
          ctx,
        ),
      ),
    ),
  );
}
export async function community(root, ctx) {
  root.replaceChildren(el("h1", {}, "Communauté"));
  if (!ctx.user) {
    root.append(
      el("p", {}, "Une session est nécessaire pour rejoindre la communauté."),
      el("a", { class: "cta", href: "#account" }, "Accéder au compte"),
    );
    return;
  }
  const contactList = el("div"),
    onlineList = el("div"),
    log = el("div"),
    gallery = el("div"),
    blockedList = el("div");
  const room = input({ value: ctx.user.defaultRoom || "lobby", maxLength: 80 }),
    text = el("textarea", { required: true, maxLength: 2000 });
  const salon = el("h3"),
    name = input({ maxLength: 32 }),
    target = input({ maxLength: 128 }),
    reason = el("textarea", { required: true, maxLength: 2000 });
  let active = ctx.user.defaultRoom || "lobby",
    lastLog = "",
    messageSequence = 0;
  async function messages() {
    const requested = active,
      sequence = ++messageSequence;
    const { items } = await api(
      "messages?room=" + encodeURIComponent(requested),
    );
    if (requested !== active || sequence !== messageSequence) return;
    const stamp = JSON.stringify([requested, items.map((m) => m.id)]);
    if (lastLog === stamp) return;
    lastLog = stamp;
    salon.textContent = requested.startsWith("dm-")
      ? "Conversation privée"
      : "Salon · " + requested;
    log.replaceChildren(
      ...items.map((m) =>
        el(
          "div",
          { class: "listitem" },
          el("b", {}, m.username),
          el(
            "small",
            {},
            " · " +
              new Date(m.created).toLocaleTimeString("fr-FR") +
              " · #" +
              m.id,
          ),
          el("p", {}, m.text),
        ),
      ),
    );
    if (!items.length) log.textContent = "Aucun message dans ce salon.";
  }
  async function enter(next) {
    const previous = active;
    active = next;
    try {
      await messages();
      room.value = active;
    } catch (e) {
      active = previous;
      throw e;
    }
  }
  function direct(uid) {
    return enter("dm-" + [ctx.user.id, uid].sort((a, b) => a - b).join("-"));
  }
  async function contacts() {
    const [friends, online, blocks] = await Promise.all([
      api("friends"),
      api("online"),
      api("blocks"),
    ]);
    contactList.replaceChildren(
      ...friends.items.map((u) =>
        el(
          "div",
          { class: "row" },
          u.username,
          action("Écrire", () => direct(u.id), ctx),
          action(
            "Retirer",
            async () => {
              await api("friends/" + u.id, "DELETE");
              await contacts();
            },
            ctx,
          ),
        ),
      ),
    );
    if (!friends.items.length)
      contactList.textContent = "Aucun contact enregistré.";
    onlineList.replaceChildren(
      ...online.items
        .filter((u) => u.id !== ctx.user.id)
        .map((u) =>
          el(
            "div",
            { class: "row" },
            (u.avatar || "") + " " + u.username,
            u.callsign || "",
            u.bio || "",
            action("Écrire", () => direct(u.id), ctx),
          ),
        ),
    );
    if (!onlineList.children.length)
      onlineList.textContent = "Aucune autre station visible.";
    blockedList.replaceChildren(
      ...blocks.items.map((u) =>
        el(
          "div",
          { class: "row" },
          u.username,
          action(
            "Débloquer",
            async () => {
              await api("blocks/" + u.id, "DELETE");
              await contacts();
            },
            ctx,
          ),
        ),
      ),
    );
  }
  async function creations() {
    const [{ items }, mine] = await Promise.all([
      api("gallery"),
      api("projects"),
    ]);
    gallery.replaceChildren(
      ...items.map((p) =>
        el(
          "div",
          { class: "row" },
          el("strong", {}, p.title),
          p.lab + " · #" + p.id,
          action(
            "Ouvrir une copie",
            () => ctx.transfer(p.lab, structuredClone(p.data)),
            ctx,
          ),
        ),
      ),
    );
    if (!items.length) gallery.textContent = "Aucune création publique.";
    if (mine.items.length)
      gallery.append(el("h3", {}, "Visibilité de mes projets"));
    for (const p of mine.items)
      gallery.append(
        el(
          "div",
          { class: "row" },
          p.title,
          action(
            p.public ? "Rendre privé" : "Partager dans la galerie",
            async () => {
              await api("projects/" + p.id, "PUT", { ...p, public: !p.public });
              await creations();
            },
            ctx,
          ),
        ),
      );
  }
  const relation = el(
    "select",
    {},
    option("Ajouter aux contacts", "friends"),
    option("Bloquer", "blocks"),
  );
  root.append(
    el(
      "div",
      { class: "bench" },
      el(
        "section",
        {},
        heading("Conversations"),
        form(
          "Ouvrir le salon",
          () => enter(room.value.trim()),
          field("Nom du salon", room),
        ),
        salon,
        log,
        action("Actualiser les messages", messages, ctx),
        form(
          "Envoyer",
          async () => {
            await api("messages", "POST", { room: active, text: text.value });
            text.value = "";
            await messages();
          },
          field("Votre message", text),
        ),
      ),
      el(
        "section",
        {},
        heading("Stations connectées"),
        onlineList,
        action("Actualiser la présence", contacts, ctx),
        heading("Contacts"),
        contactList,
        form(
          "Appliquer",
          async () => {
            await api(relation.value, "POST", { username: name.value });
            name.value = "";
            await contacts();
            if (relation.value === "blocks") await enter("lobby");
          },
          field("Pseudo", name),
          field("Action", relation),
        ),
        blockedList,
      ),
    ),
  );
  root.append(
    el(
      "section",
      {},
      heading("Galerie de créations"),
      gallery,
      action("Actualiser la galerie", creations, ctx),
    ),
    el(
      "details",
      {},
      el("summary", {}, "Signaler un contenu"),
      form(
        "Transmettre le signalement",
        async () => {
          await api("reports", "POST", {
            subject: target.value,
            text: reason.value,
          });
          target.value = "";
          reason.value = "";
          ctx.notify("Signalement transmis.");
        },
        field("Contenu concerné · type et identifiant", target),
        field("Motif", reason),
      ),
    ),
  );
  await Promise.all([contacts(), messages(), creations()]).catch((e) =>
    ctx.notify(e.message),
  );
  let refreshing = false,
    ticks = 0;
  const timer = setInterval(async () => {
    if (refreshing || document.hidden || !root.isConnected) return;
    refreshing = true;
    try {
      await messages();
      if (++ticks % 5 === 0) await contacts();
    } catch {
      salon.textContent =
        "Connexion interrompue · nouvelle tentative automatique";
      lastLog = "";
    } finally {
      refreshing = false;
    }
  }, 4000);
  return () => clearInterval(timer);
}
