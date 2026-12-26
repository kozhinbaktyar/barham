// Firebase push keys start with the time they were made, so orders can be
// fetched by date (orderByKey) without downloading the old ones.
const C = "-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz";
export function keyAt(ms) {
  let s = "";
  for (let i = 0; i < 8; i++) { s = C[ms % 64] + s; ms = Math.floor(ms / 64); }
  return s;
}
export const newKey = () => keyAt(Date.now()) + Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => C[b % 64]).join("");
