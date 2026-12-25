/* Ten-pin scoring from a flat list of rolls. */
/* N frames: 10 for a full game, 3 for a quick one. The last frame has the bonus balls. */
export function frames(rolls, N = 10) {
  const out = []; let i = 0, total = 0;
  for (let f = 0; f < N; f++) {
    const a = rolls[i], b = rolls[i + 1], c = rolls[i + 2];
    const fr = { rolls: [], total: null, done: false };
    if (a === undefined) { out.push(fr); continue; }
    if (f === N - 1) {
      fr.rolls = rolls.slice(i, i + 3);
      const need = a === 10 || a + (b ?? 0) === 10 ? 3 : 2;
      fr.done = fr.rolls.length >= need;
      if (fr.done && total !== null) fr.total = total + fr.rolls.reduce((s, v) => s + v, 0);
    } else {
      const strike = a === 10; fr.rolls = strike ? [a] : rolls.slice(i, i + 2);
      fr.done = strike || b !== undefined;
      const ready = strike || a + (b ?? 0) === 10 ? c !== undefined : b !== undefined;
      if (ready && total !== null) { total += a + b + (strike || a + b === 10 ? c : 0); fr.total = total; } else total = null;
      i += strike ? 1 : 2;
    }
    out.push(fr);
  }
  return out;
}
export const gameOver = (rolls, N = 10) => frames(rolls, N)[N - 1].done;
/* true when the next roll faces a full rack */
export function freshRack(rolls, N = 10) {
  const fs = frames(rolls, N), f = fs.findIndex(x => !x.done);
  if (f < 0) return true;
  const r = fs[f].rolls;
  if (f < N - 1) return r.length === 0;
  if (r.length === 0) return true;
  if (r.length === 1) return r[0] === 10;
  return r[1] === 10 && r[0] === 10 || r[0] !== 10 && r[0] + r[1] === 10;
}
export function marks(fr) {
  const m = []; let left = 10, first = true;
  for (const v of fr.rolls) {
    if (v === left) { m.push(first ? 'X' : '/'); left = 10; first = true; }
    else { m.push(v === 0 ? '-' : String(v)); if (first) { left = 10 - v; first = false; } else { left = 10; first = true; } }
  }
  return m;
}
/* points so far, counting the bonus pins already thrown */
export function soFar(rolls, N = 10) {
  let i = 0, t = 0; const at = k => rolls[k] ?? 0;
  for (let f = 0; f < N && i < rolls.length; f++) {
    if (f === N - 1) { t += rolls.slice(i, i + 3).reduce((s, v) => s + v, 0); break; }
    if (at(i) === 10) { t += 10 + at(i + 1) + at(i + 2); i++; } else { t += at(i) + at(i + 1) + (at(i) + at(i + 1) === 10 ? at(i + 2) : 0); i += 2; }
  }
  return t;
}
/* strikes in a row up to now */
export function streak(rolls, N = 10) {
  let n = 0; for (const f of frames(rolls, N)) for (const m of marks(f)) n = m === 'X' ? n + 1 : 0; return n;
}
