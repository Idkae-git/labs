export function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else if (k === "class") node.className = v;
    else node[k] = v;
  }
  node.append(...kids.filter((k) => k !== null && k !== undefined));
  return node;
}
export const button = (label, fn) =>
  el("button", { type: "button", onclick: fn }, label);
export const field = (label, input) => el("label", {}, label, input);
export async function api(path, method = "GET", data) {
  const response = await fetch("/api/" + path, {
    method,
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
  });
  const result = await response.json();
  if (!response.ok)
    throw Error(
      typeof result.error === "string" ? result.error : "Requête refusée.",
    );
  return result;
}
