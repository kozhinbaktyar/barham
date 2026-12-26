// Small replacement for the Firebase database SDK on the customer pages.
// It uses short HTTP requests (no open connection) and keeps the menu on the phone.
import {firebaseConfig} from "./config.js";
import {newKey} from "./keys.js";
const URL_ = firebaseConfig.databaseURL, POLL = 20000, MENU = "bb_menu", MAX_AGE = 6 * 3600000;

async function call(path, options) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 20000);
  try {
    const r = await fetch(URL_ + "/" + path + ".json" + (options ? "?print=silent" : ""), {cache: "no-store", signal: c.signal, ...options});
    if (!r.ok) throw new Error("database " + r.status);
    return options ? null : await r.json();
  } finally { clearTimeout(t); }
}

export const getDatabase = () => null;
export const ref = (db, path) => path;

// Runs fn now, every `ms`, and when the app comes back to the screen.
function repeat(fn, ms) {
  let busy = false;
  const run = async () => {
    if (busy || document.hidden) return;
    busy = true;
    try { await fn(); } finally { busy = false; }
  };
  const timer = setInterval(run, ms);
  document.addEventListener("visibilitychange", run);
  run();
  return () => { clearInterval(timer); document.removeEventListener("visibilitychange", run); };
}

const snap = (v) => ({val: () => v});

// The menu is downloaded again only when settings/menuVersion changes.
function menu(cb, fail) {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(MENU)); } catch {}
  // Deferred: the page must finish setting itself up before the first draw.
  if (saved) { const data = saved.data; setTimeout(() => cb(snap(data))); }
  let fetched = false;
  return repeat(async () => {
    const v = await call("settings/menuVersion").catch(() => null);
    // Without a readable version, download only once per opening, not every minute.
    // Also refresh after some hours, in case a change did not update the version.
    if (saved && Date.now() - saved.t < MAX_AGE && (v === null ? fetched : saved.v === v)) return;
    try {
      const data = await call("items");
      fetched = true;
      const changed = !saved || JSON.stringify(saved.data) !== JSON.stringify(data);
      saved = {v, data, t: Date.now()};
      try { localStorage.setItem(MENU, JSON.stringify(saved)); } catch {}
      if (changed) cb(snap(data));
    } catch (e) { if (!saved && fail) fail(e); }
  }, 60000);
}

export function onValue(path, cb, fail) {
  if (path === "items") return menu(cb, fail);
  let last, stop = null, finished = false;
  stop = repeat(async () => {
    if (finished) return;
    try {
      const v = await call(path);
      if (v !== last) { last = v; cb(snap(v)); }
      // A finished order never changes again.
      if (path.endsWith("/status") && (v === null || v === "done" || v === "cancelled")) finished = true;
    } catch (e) {
      if (/ 40[13]$/.test(e.message) && fail) { finished = true; fail(e); }
    }
  }, POLL);
  return stop;
}

export function push(path) {
  const key = newKey();
  return {key, path: path + "/" + key};
}

export const set = (r, value) => call(r.path, {method: "PUT", body: JSON.stringify(value)});
