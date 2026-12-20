const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const mod = (n) => ((n % 26) + 26) % 26;
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
export const methods = [
  "César",
  "ROT13",
  "Vigenère",
  "Affine",
  "Atbash",
  "Substitution",
  "Transposition",
  "Playfair",
  "Enigma",
  "Base64",
  "Binaire",
  "Hexadécimal",
  "ASCII",
  "UTF-8",
  "SHA-256",
  "SHA-512",
  "AES-GCM",
  "RSA-OAEP",
  "ECDSA",
];
const bytes = new TextEncoder();
const decode = (b) => new TextDecoder("utf-8", { fatal: true }).decode(b);
export function base64(b) {
  return btoa(
    Array.from(new Uint8Array(b), (n) => String.fromCharCode(n)).join(""),
  );
}
const un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export function historical(method, text, key = "", reverse = false) {
  if (text.length > 32000) throw Error("Texte limité à 32 000 caractères.");
  const k = key.toUpperCase(),
    sign = reverse ? -1 : 1;
  let i = 0,
    shift;
  if (method === "César" && !/^-?\d{1,5}$/.test(key))
    throw Error("Décalage entier requis.");
  if (method === "Vigenère" && !/^[A-Z]+$/.test(k))
    throw Error("Clé alphabétique requise.");
  let [a, b] = key.split(",").map(Number);
  if (
    method === "Affine" &&
    (!/^\d{1,2},\d{1,2}$/.test(key) || gcd(a, 26) !== 1)
  )
    throw Error("Paramètres a,b invalides. a doit être premier avec 26.");
  if (
    method === "Substitution" &&
    (k.length !== 26 || new Set(k).size !== 26 || !/^[A-Z]+$/.test(k))
  )
    throw Error("Saisir une permutation des 26 lettres.");
  if (method === "Transposition") {
    const cols = Number(key);
    if (!Number.isInteger(cols) || cols < 2 || cols > 32)
      throw Error("Choisir entre 2 et 32 colonnes.");
    const chars = Array.from(text),
      out = [];
    let pos = 0;
    for (let col = 0; col < cols; col++)
      for (let row = col; row < chars.length; row += cols) {
        if (reverse) out[row] = chars[pos++];
        else out.push(chars[row]);
      }
    return out.join("");
  }
  if (method === "Playfair") {
    if (!/^[A-Z]+$/.test(k)) throw Error("Mot-clé alphabétique requis.");
    const square = [...new Set((k + alphabet).replaceAll("J", "I"))].join("");
    let input = text
        .toUpperCase()
        .replaceAll("J", "I")
        .replace(/[^A-Z]/g, ""),
      out = "";
    if (reverse && input.length % 2) throw Error("Paires incomplètes.");
    for (let p = 0; p < input.length;) {
      const x = input[p++];
      const y =
        input[p] && (!reverse && input[p] === x ? false : true)
          ? input[p++]
          : x === "X"
            ? "Q"
            : "X";
      const m = square.indexOf(x),
        n = square.indexOf(y),
        r = Math.floor(m / 5),
        s = Math.floor(n / 5),
        u = m % 5,
        v = n % 5;
      if (r === s)
        out +=
          square[r * 5 + ((u + sign + 5) % 5)] +
          square[s * 5 + ((v + sign + 5) % 5)];
      else if (u === v)
        out +=
          square[((r + sign + 5) % 5) * 5 + u] +
          square[((s + sign + 5) % 5) * 5 + v];
      else out += square[r * 5 + v] + square[s * 5 + u];
    }
    return out;
  }
  const rotors = [
    "EKMFLGDQVZNTOWYHXUSPAIBRCJ",
    "AJDKSIRUXBLHWTMCQGZNPYFVOE",
    "BDFHJLCPRTXVZNYEIWGAKMUSQO",
  ];
  let order, pos;
  if (method === "Enigma") {
    if (!/^[123]{3} [A-Z]{3}$/.test(k) || new Set(k.slice(0, 3)).size !== 3)
      throw Error("Exemple de configuration : 123 AAA.");
    order = [...k.slice(0, 3)].map((n) => Number(n) - 1);
    pos = [...k.slice(4)].map((c) => alphabet.indexOf(c));
  }
  return text.replace(/[a-z]/gi, (c) => {
    let n = alphabet.indexOf(c.toUpperCase());
    switch (method) {
      case "Enigma": {
        let mid = pos[1] === [16, 4, 21][order[1]],
          right = pos[2] === [16, 4, 21][order[2]];
        if (mid) pos[0] = mod(pos[0] + 1);
        if (mid || right) pos[1] = mod(pos[1] + 1);
        pos[2] = mod(pos[2] + 1);
        for (let j = 2; j >= 0; j--)
          n = mod(alphabet.indexOf(rotors[order[j]][mod(n + pos[j])]) - pos[j]);
        n = alphabet.indexOf("YRUHQSLDPXNGOKMIEBFZCWVJAT"[n]);
        for (let j = 0; j < 3; j++)
          n = mod(rotors[order[j]].indexOf(alphabet[mod(n + pos[j])]) - pos[j]);
        break;
      }
      case "Affine":
        n = reverse
          ? Array.from({ length: 26 }, (_, j) => j).find(
              (j) => mod(a * j + b) === n,
            )
          : mod(a * n + b);
        break;
      case "Atbash":
        n = 25 - n;
        break;
      case "Substitution":
        n = reverse ? k.indexOf(alphabet[n]) : alphabet.indexOf(k[n]);
        break;
      case "César":
      case "ROT13":
      case "Vigenère":
        shift =
          method === "ROT13"
            ? 13
            : method === "César"
              ? Number(key)
              : alphabet.indexOf(k[i++ % k.length]);
        n = mod(n + sign * shift);
        break;
      default:
        throw Error("Méthode inconnue.");
    }
    return c === c.toLowerCase() ? alphabet[n].toLowerCase() : alphabet[n];
  });
}
export async function makeKey(method) {
  const alg =
    method === "AES-GCM"
      ? { name: method, length: 256 }
      : method === "ECDSA"
        ? { name: method, namedCurve: "P-256" }
        : {
            name: "RSA-OAEP",
            modulusLength: 2048,
            publicExponent: new Uint8Array([1, 0, 1]),
            hash: "SHA-256",
          };
  const pair = await crypto.subtle.generateKey(
    alg,
    true,
    method === "ECDSA" ? ["sign", "verify"] : ["encrypt", "decrypt"],
  );
  const exportKey = (k) => crypto.subtle.exportKey("jwk", k);
  return pair.publicKey
    ? {
        public: await exportKey(pair.publicKey),
        private: await exportKey(pair.privateKey),
      }
    : await exportKey(pair);
}
export async function transform(
  method,
  text,
  key = "",
  reverse = false,
  signature = "",
) {
  if (text.length > 32000) throw Error("Texte trop long.");
  const data = bytes.encode(text);
  if (method.startsWith("SHA-"))
    return Array.from(
      new Uint8Array(await crypto.subtle.digest(method, data)),
      (n) => n.toString(16).padStart(2, "0"),
    ).join("");
  if (method === "Base64") return reverse ? decode(un64(text)) : base64(data);
  if (["Hexadécimal", "Binaire", "ASCII", "UTF-8"].includes(method)) {
    const radix = method === "Binaire" ? 2 : method === "Hexadécimal" ? 16 : 10;
    if (method === "ASCII" && !reverse && data.some((n) => n > 127))
      throw Error("Caractère hors ASCII.");
    if (!reverse)
      return Array.from(data, (n) =>
        n.toString(radix).padStart(radix === 2 ? 8 : radix === 16 ? 2 : 1, "0"),
      ).join(" ");
    if (!text.trim()) return "";
    const vals = text.trim().split(/\s+/);
    if (
      vals.some(
        (s) =>
          !(
            radix === 2
              ? /^[01]{1,8}$/
              : radix === 16
                ? /^[a-f\d]{1,2}$/i
                : /^\d{1,3}$/
          ).test(s) || parseInt(s, radix) > (method === "ASCII" ? 127 : 255),
      )
    )
      throw Error("Octet invalide.");
    return decode(Uint8Array.from(vals, (s) => parseInt(s, radix)));
  }
  if (["AES-GCM", "RSA-OAEP", "ECDSA"].includes(method)) {
    const jwk = JSON.parse(key),
      sign = method === "ECDSA",
      usage = sign
        ? reverse
          ? "verify"
          : "sign"
        : reverse
          ? "decrypt"
          : "encrypt";
    const alg = sign
      ? { name: method, namedCurve: "P-256" }
      : method === "RSA-OAEP"
        ? { name: method, hash: "SHA-256" }
        : { name: method };
    const imported = await crypto.subtle.importKey(
      "jwk",
      jwk[usage === "sign" || usage === "decrypt" ? "private" : "public"] ??
        jwk,
      alg,
      false,
      [usage],
    );
    if (sign) {
      const params = { name: method, hash: "SHA-256" };
      return reverse
        ? (await crypto.subtle.verify(params, imported, un64(signature), data))
          ? "Signature valide"
          : "Signature invalide"
        : base64(await crypto.subtle.sign(params, imported, data));
    }
    const raw = reverse ? un64(text) : data,
      iv =
        method === "AES-GCM"
          ? reverse
            ? raw.slice(0, 12)
            : crypto.getRandomValues(new Uint8Array(12))
          : null;
    const params = iv ? { name: method, iv } : { name: method };
    if (reverse)
      return decode(
        await crypto.subtle.decrypt(params, imported, iv ? raw.slice(12) : raw),
      );
    const encrypted = new Uint8Array(
      await crypto.subtle.encrypt(params, imported, data),
    );
    return base64(iv ? new Uint8Array([...iv, ...encrypted]) : encrypted);
  }
  return historical(method, text, key, reverse);
}
