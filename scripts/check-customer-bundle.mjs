import { existsSync } from "node:fs";

if (process.env.VERCEL === "1") {
  const required = [
    "index.html",
    "flutter_bootstrap.js",
    "main.dart.js",
    "assets/AssetManifest.bin",
    "assets/FontManifest.json",
    "canvaskit/canvaskit.js",
    "canvaskit/canvaskit.wasm",
    "canvaskit/chromium/canvaskit.js",
    "canvaskit/chromium/canvaskit.wasm",
  ];
  const missing = required.filter(
    (file) => !existsSync(new URL("../public/customer/" + file, import.meta.url)),
  );
  if (missing.length) {
    console.error(
      "The Flutter customer app is missing from this deployment. Run sh scripts/customer.sh from the dashboard checkout with Flutter installed, then include public/customer in the Git commit.",
    );
    console.error("Missing under public/customer:", missing.join(", "));
    process.exitCode = 1;
  }
}
