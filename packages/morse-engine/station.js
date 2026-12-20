export function station(room, onEvent, onState) {
  const url = "/api/events?room=" + encodeURIComponent(room),
    feed = new EventSource(url);
  feed.onmessage = (e) => {
    try {
      onEvent(JSON.parse(e.data));
    } catch {
      onState("Événement illisible");
    }
  };
  feed.onopen = () => onState("Connecté · " + room);
  feed.onerror = () =>
    onState("Connexion interrompue · reconnexion automatique");
  let queue = Promise.resolve();
  function send(type, data, to) {
    const run = async () => {
      if (feed.readyState !== EventSource.OPEN)
        throw Error("Station déconnectée");
      const res = await fetch("/api/event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ room, type, data, to }),
      });
      if (!res.ok)
        throw Error(
          res.status === 409
            ? "Fréquence occupée"
            : "Transmission refusée (" + res.status + ")",
        );
    };
    const result = queue.then(run);
    queue = result.catch(() => {});
    return result;
  }
  return { send, close: () => feed.close() };
}
