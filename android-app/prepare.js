// Copies the customer web page into www/ so it ships inside the app.
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const out = path.join(__dirname, "www");
fs.mkdirSync(out, { recursive: true });
for (const f of ["logo.png", "ph.png", "icon-192.png", "icon-512.png"])
  fs.copyFileSync(path.join(root, f), path.join(out, f));
// The "install app" button makes no sense inside the installed app.
const html = fs.readFileSync(path.join(root, "customer.html"), "utf8")
  .replace("</head>", "<style>#inst{display:none!important}</style>\n</head>")
  .replace(/^if\("serviceWorker"in navigator\).*$/m, "");
fs.writeFileSync(path.join(out, "index.html"), html);
