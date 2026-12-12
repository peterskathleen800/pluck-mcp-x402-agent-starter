#!/usr/bin/env node
// Local MCP server (stdio transport, zero dependencies).
//
// Exposes shop-specific tools next to Pluck's remote MCP server:
//   product_search    - search your catalog (stub: sample data / SHOP_API_BASE)
//   order_lookup      - look up an order by id (stub)
//   score_tiktok_hook - Pluck hook scorer via src/pluck.js
//   audit_product_url - Pluck product-page audit via src/pluck.js
//
// Speaks JSON-RPC 2.0: initialize, tools/list, tools/call, ping.
// Run directly for a smoke test:  echo '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | node src/server.js

import { createInterface } from "node:readline";
import { scoreTiktokHook, auditProductUrl } from "./pluck.js";

const SAMPLE_CATALOG = [
  { sku: "WB-001", name: "Insulated Steel Water Bottle 750ml", price_usd: 18.9, stock: 142 },
  { sku: "SR-002", name: "Vitamin C Brightening Serum 30ml", price_usd: 24.5, stock: 67 },
  { sku: "LP-003", name: "LED Sunset Lamp", price_usd: 15.99, stock: 0 },
];

const SAMPLE_ORDERS = {
  "ORD-1001": { id: "ORD-1001", status: "shipped", total_usd: 43.4, carrier: "USPS", eta_days: 3 },
  "ORD-1002": { id: "ORD-1002", status: "processing", total_usd: 18.9, carrier: null, eta_days: null },
};

async function shopFetch(path) {
  const base = process.env.SHOP_API_BASE;
  if (!base) return null;
  const res = await fetch(new URL(path, base), {
    headers: process.env.SHOP_API_KEY ? { Authorization: `Bearer ${process.env.SHOP_API_KEY}` } : {},
  });
  if (!res.ok) throw new Error(`Shop API ${path} -> HTTP ${res.status}`);
  return res.json();
}

export const TOOLS = [
  {
    name: "product_search",
    description: "Search the shop catalog by keyword, optionally capped by price. Returns matching products with stock.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Keyword, e.g. 'water bottle'" },
        max_price_usd: { type: "number", description: "Optional price ceiling in USD" },
      },
      required: ["query"],
    },
    async run({ query, max_price_usd }) {
      const live = await shopFetch(`/products?q=${encodeURIComponent(query)}`);
      const items = live ?? SAMPLE_CATALOG.filter((p) =>
        p.name.toLowerCase().includes(String(query).toLowerCase()));
      return max_price_usd ? items.filter((p) => p.price_usd <= max_price_usd) : items;
    },
  },
  {
    name: "order_lookup",
    description: "Look up an order by id and return status, total, carrier and ETA.",
    inputSchema: {
      type: "object",
      properties: { order_id: { type: "string", description: "e.g. ORD-1001" } },
      required: ["order_id"],
    },
    async run({ order_id }) {
      const live = await shopFetch(`/orders/${encodeURIComponent(order_id)}`);
      return live ?? SAMPLE_ORDERS[order_id] ?? { error: `order ${order_id} not found` };
    },
  },
  {
    name: "score_tiktok_hook",
    description: "Score a TikTok Shop video hook (0-3 retention scale) via Pluck.",
    inputSchema: {
      type: "object",
      properties: { hook: { type: "string", description: "The opening line of the video" } },
      required: ["hook"],
    },
    run: ({ hook }) => scoreTiktokHook(hook),
  },
  {
    name: "audit_product_url",
    description: "Audit a product page URL for conversion issues via Pluck.",
    inputSchema: {
      type: "object",
      properties: { url: { type: "string", description: "Product page URL" } },
      required: ["url"],
    },
    run: ({ url }) => auditProductUrl(url),
  },
];

function send(obj) {
  process.stdout.write(JSON.stringify(obj) + "\n");
}

async function handle(msg) {
  const { id, method, params } = msg;
  if (method === "initialize") {
    return send({
      jsonrpc: "2.0", id,
      result: {
        protocolVersion: params?.protocolVersion || "2025-03-26",
        capabilities: { tools: {} },
        serverInfo: { name: "shop-local", version: "0.1.0" },
      },
    });
  }
  if (method === "ping") return send({ jsonrpc: "2.0", id, result: {} });
  if (method === "tools/list") {
    return send({
      jsonrpc: "2.0", id,
      result: { tools: TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) },
    });
  }
  if (method === "tools/call") {
    const tool = TOOLS.find((t) => t.name === params?.name);
    if (!tool) {
      return send({ jsonrpc: "2.0", id, error: { code: -32602, message: `unknown tool: ${params?.name}` } });
    }
    try {
      const result = await tool.run(params.arguments || {});
      return send({
        jsonrpc: "2.0", id,
        result: { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] },
      });
    } catch (err) {
      return send({
        jsonrpc: "2.0", id,
        result: { isError: true, content: [{ type: "text", text: String(err.message || err) }] },
      });
    }
  }
  if (id !== undefined) {
    return send({ jsonrpc: "2.0", id, error: { code: -32601, message: `method not found: ${method}` } });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const rl = createInterface({ input: process.stdin });
  rl.on("line", (line) => {
    if (!line.trim()) return;
    try { handle(JSON.parse(line)); } catch { /* ignore malformed lines */ }
  });
}
