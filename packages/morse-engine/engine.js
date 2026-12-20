export const alphabet = Object.fromEntries(
  [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,?/=-"].map((c, i) => [
    c,
    ".- -... -.-. -.. . ..-. --. .... .. .--- -.- .-.. -- -. --- .--. --.- .-. ... - ..- ...- .-- -..- -.-- --.. ----- .---- ..--- ...-- ....- ..... -.... --... ---.. ----. .-.-.- --..-- ..--.. -..-. -...- -....-".split(
      " ",
    )[i],
  ]),
);
const reverse = Object.fromEntries(
  Object.entries(alphabet).map(([k, v]) => [v, k]),
);
export const unit = (wpm) =>
  1200 / Math.min(60, Math.max(5, Number(wpm) || 15));
export function encode(text) {
  const clean = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase();
  return clean
    .split(/\s+/)
    .map((w) =>
      [...w]
        .map((c) => {
          if (!alphabet[c])
            throw Error("Caractère absent de cet alphabet : " + c);
          return alphabet[c];
        })
        .join(" "),
    )
    .join(" / ");
}
export function decode(code) {
  return code
    .trim()
    .split(/\s*\/\s*/)
    .map((w) =>
      w
        .trim()
        .split(/\s+/)
        .map((c) => reverse[c] ?? (c ? "�" : ""))
        .join(""),
    )
    .join(" ");
}
export function pulses(code) {
  const events = [];
  let t = 0;
  for (const [i, w] of code
    .trim()
    .split(/\s*\/\s*/)
    .entries()) {
    if (i) t += 7;
    for (const [j, l] of w.split(/\s+/).entries()) {
      if (j) t += 3;
      for (const [k, s] of [...l].entries()) {
        if (k) t++;
        const n = s === "-" ? 3 : 1;
        events.push([t, n]);
        t += n;
      }
    }
  }
  return events;
}
export function appendKey(code, duration, gap, ms) {
  return (
    code +
    (code ? (gap >= 6 * ms ? " / " : gap >= 2 * ms ? " " : "") : "") +
    (duration >= 2 * ms ? "-" : ".")
  );
}
