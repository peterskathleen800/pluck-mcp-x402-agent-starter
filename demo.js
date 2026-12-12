#!/usr/bin/env node
// Demo: no install, no key, no wallet. Runs offline in mock mode.
//   node demo.js
// Set PLUCK_MODE=free to call Pluck's free preview mirrors instead.

import { TOOLS } from "./src/server.js";

const call = (name, args) => TOOLS.find((t) => t.name === name).run(args);

console.log("Tools:", TOOLS.map((t) => t.name).join(", "));

const products = await call("product_search", { query: "serum" });
console.log("Product search 'serum':", JSON.stringify(products));

const order = await call("order_lookup", { order_id: "ORD-1001" });
console.log("Order ORD-1001:", JSON.stringify(order));

const hook = await call("score_tiktok_hook", {
  hook: "POV: your skin barrier is broken and nothing works",
});
console.log(`Hook score: ${hook.score} / 3${hook.mock ? " (mock)" : ""} — ${hook.verdict ?? ""}`);

const audit = await call("audit_product_url", { url: "https://example.com/product" });
console.log(`Product audit: ${audit.url} — issues: ${(audit.issues ?? []).join("; ") || "none"}${audit.mock ? " (mock)" : ""}`);

console.log("Demo done. Set PLUCK_MODE=free in .env to call the real free mirrors,");
console.log("or PLUCK_MODE=x402 with a Base wallet to pay per call.");
