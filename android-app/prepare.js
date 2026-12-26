// Copies the customer web page into www/ so it ships inside the app.
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const out = path.join(__dirname, "www");
fs.mkdirSync(out, { recursive: true });
for (const f of ["logo.png", "ph.png", "icon-192.png", "icon-512.png", "config.js", "lite.js", "keys.js"])
  fs.copyFileSync(path.join(root, f), path.join(out, f));
// Ask for notification permission and keep this phone's push token for new orders.
const push = `<script>
(async () => {
  const P = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.PushNotifications;
  if (!P) return;
  await P.addListener("registration", t => { window.bbToken = t.value; fetch("https://barhemball-default-rtdb.asia-southeast1.firebasedatabase.app/tokens/" + t.value + ".json", { method: "PUT", body: "true" }).catch(() => {}); });
  if ((await P.requestPermissions()).receive === "granted") await P.register();
})();
</script>
`;

// The "install app" button makes no sense inside the installed app.
const html = fs.readFileSync(path.join(root, "customer.html"), "utf8")
  .replace("</head>", "<style>#inst{display:none!important}</style>\n</head>")
  .replace(/^if\("serviceWorker"in navigator\).*$/m, "")
  .replace("</body>", () => push + "</body>");
fs.writeFileSync(path.join(out, "index.html"), html);
