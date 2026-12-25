// Cloudflare Worker: sends a push notification to the customer after staff change an order's status,
// and offers to all customers.
// Needs one secret: FIREBASE_SERVICE_ACCOUNT (the service account JSON).
const DB = "https://barhemball-default-rtdb.asia-southeast1.firebasedatabase.app";
const API_KEY = "AIzaSyDSsIuDFMBivodKyHieeE9-atFJbktLyZk"; // public web config key
const TEXT = {
  ready: "داواکارییەکەت ئامادەیە",
  onway: "داواکارییەکەت بەڕێکەوت",
  done: "داواکارییەکەت گەیشت. نۆشی گیانت بێت!",
  cancelled: "داواکارییەکەت هەڵوەشێندرایەوە",
};
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
};
const reply = (status, msg) => new Response(JSON.stringify({ msg }), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const b64url = (data) => {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

async function accessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const unsigned = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" })) + "." + b64url(JSON.stringify({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  }));
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----|\s/g, "")), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned));
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: unsigned + "." + b64url(sig) }),
  });
  if (!res.ok) throw new Error("google token " + res.status);
  return (await res.json()).access_token;
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { headers: CORS });
    if (request.method !== "POST") return reply(405, "POST only");
    try {
      const idToken = (request.headers.get("Authorization") || "").replace(/^Bearer /, "");
      const { orderId, offer } = await request.json();
      const title = String(offer?.title || "").trim().slice(0, 60);
      const text = String(offer?.body || "").trim().slice(0, 200);
      if (!idToken || (offer ? !title || !text : !/^[A-Za-z0-9_-]+$/.test(orderId || ""))) return reply(400, "bad request");

      // Who is calling? Google checks the sign-in token for us.
      const who = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + API_KEY, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
      const uid = who.ok ? (await who.json()).users?.[0]?.localId : null;
      if (!uid) return reply(401, "not signed in");

      if (!env.FIREBASE_SERVICE_ACCOUNT) return reply(500, "secret FIREBASE_SERVICE_ACCOUNT is missing");
      const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
      const auth = { Authorization: "Bearer " + (await accessToken(sa)) };
      const read = async (path) => {
        const r = await fetch(DB + "/" + path + ".json", { headers: auth });
        if (!r.ok) throw new Error("database " + r.status);
        return r.json();
      };

      // Only staff may send notifications.
      const role = await read("staff/" + uid + "/role");
      if (!role) return reply(403, "not staff");

      const send = (target) => fetch("https://fcm.googleapis.com/v1/projects/" + sa.project_id + "/messages:send", {
        method: "POST",
        headers: { ...auth, "Content-Type": "application/json" },
        body: JSON.stringify({ message: { ...target, android: { priority: "HIGH" } } }),
      });

      // Offers go to every known phone, through one FCM topic.
      if (offer) {
        if (role !== "admin") return reply(403, "admin only");
        const [saved, orders] = await Promise.all([read("tokens"), read("orders")]);
        const tokens = [...new Set([...Object.keys(saved || {}), ...Object.values(orders || {}).map((o) => o.token).filter(Boolean)])];
        if (!tokens.length) return reply(200, "no phones");
        for (let n = 0; n < tokens.length; n += 1000) {
          const added = await fetch("https://iid.googleapis.com/iid/v1:batchAdd", {
            method: "POST",
            headers: { ...auth, access_token_auth: "true", "Content-Type": "application/json" },
            body: JSON.stringify({ to: "/topics/offers", registration_tokens: tokens.slice(n, n + 1000) }),
          });
          if (!added.ok) return reply(502, "topic " + added.status);
        }
        const sent = await send({ topic: "offers", notification: { title, body: text } });
        return sent.ok ? reply(200, "sent") : reply(502, "fcm " + sent.status);
      }

      const order = await read("orders/" + orderId);
      const custom = (await read("settings/notify")) || {};
      const body = TEXT[order?.status] && (custom[order.status] || TEXT[order.status]);
      if (!body || !order.token) return reply(200, "nothing to send");

      const sent = await send({ token: order.token, notification: { title: custom.title || "بەرهەمی باڵ", body } });
      return sent.ok ? reply(200, "sent") : reply(502, "fcm " + sent.status);
    } catch (e) {
      console.error(e.message);
      return reply(500, "error");
    }
  },
};
