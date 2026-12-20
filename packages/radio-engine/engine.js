export function frequency(value) {
  const f = Number(value);
  if (!Number.isFinite(f) || f < 0.1 || f > 999.999)
    throw Error("Fréquence attendue entre 0,100 et 999,999 MHz.");
  return Math.round(f * 1000) / 1000;
}
export const modes = ["FM", "AM", "USB", "LSB", "CW"];
export function strength(vfo, carrier) {
  return Math.max(0, 100 - Math.round(Math.abs(vfo - carrier) * 1000) * 5);
}
export function reception(vfo, carrier, squelch) {
  const level = strength(vfo, carrier);
  return { level, open: level > 0 && level >= squelch };
}
export const nato =
  "Alfa Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliett Kilo Lima Mike November Oscar Papa Quebec Romeo Sierra Tango Uniform Victor Whiskey X-ray Yankee Zulu".split(
    " ",
  );
