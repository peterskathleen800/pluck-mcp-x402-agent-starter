# Pluck MCP + x402 Ecommerce / TikTok Shop Agent Starter

A minimal, runnable starter template for building an AI agent on top of
[Pluck](https://plucklive.com/agents) — pay-per-call ecommerce and TikTok Shop
APIs (URL-to-Markdown, Shopify extraction, TikTok hook scoring, SEO audits,
domain intel, and more), paid per call in USDC on Base via the
[x402](https://www.x402.org/) protocol, or through Pluck's official MCP server.

No API key or subscription is required to start: every paid endpoint has a
free preview mirror, and the MCP server answers without auth. When you are
ready to pay per call, plug in a Base wallet (x402) or a Pluck Pro key.

## What is in this template

| Path | What it does |
| --- | --- |
| `src/server.js` | Local MCP server (stdio, zero dependencies) exposing `product_search`, `order_lookup`, `score_tiktok_hook`, and `audit_product_url` tools for Claude Code / Cursor |
| `src/pluck.js` | Pluck client: free-mirror calls, x402 `402 Payment Required` challenge parsing, and a payment placeholder you wire to `@x402/fetch` |
| `demo.js` | Offline-friendly demo: lists tools, scores a TikTok hook, audits a product URL (falls back to mock data with no network) |
| `mcp.json` | Ready-to-paste MCP config: Pluck's remote MCP server + this local server |
| `.env.example` | All configuration knobs, documented |

## Quick start

```bash
git clone https://github.com/peterskathleen800/pluck-mcp-x402-agent-starter.git
cd pluck-mcp-x402-agent-starter
cp .env.example .env        # defaults work as-is for the free tier
node demo.js                # no install step, no dependencies
```

Expected output (mock fallback shown when offline):

```text
Tools: product_search, order_lookup, score_tiktok_hook, audit_product_url
Hook score: 1.67 / 3 (mock)
Product audit: example.com — title ok, price found (mock)
Demo done. Set PLUCK_MODE=live in .env to call the real free mirrors.
```

## Use with Claude Code

Attach Pluck's official remote MCP server in one line:

```bash
claude mcp add --transport http pluck https://plucklive.com/api/mcp
```

Or copy `mcp.json` into your project (Claude Code reads `.mcp.json`,
Cursor reads `.cursor/mcp.json`). It registers both the remote Pluck server
(16+ tools: `extract_url_markdown`, `extract_shopify_product`,
`score_tiktok_hook`, `generate_tiktok_script`, `audit_seo_geo_meta`, …)
and this repo's local server for your own shop-specific tools.

Then ask your agent things like:

- "Score this TikTok hook for our new serum: 'POV: your skin barrier is broken'"
- "Audit this product URL and tell me what is missing for conversion"
- "Search our catalog for water bottles under $20" (local `product_search` stub — wire it to your store)

## Paying per call (x402)

Paid endpoints live under `https://plucklive.com/api/x402/*`. A call without
payment returns `HTTP 402` with a standard x402 v2 challenge: exact price
($0.002–$0.05 per call), asset (Base USDC), pay-to address, and an example
response — so your agent can read the contract before spending anything.

`src/pluck.js` parses that challenge for you. To actually settle, install a
signer and flip one flag:

```bash
npm install @x402/fetch viem
```

```js
// src/pluck.js — replace payChallenge() with your signer, e.g. @x402/fetch
// wrapping fetch with an EIP-3009 USDC authorization from your Base wallet.
```

No crypto wallet? Pluck also sells a one-time Pro key; put it in
`PLUCK_API_KEY` and the client sends it as the `x-pluck-key` header instead.

## Configuration

See `.env.example`. The important ones:

- `PLUCK_MODE` — `mock` (default, offline), `free` (free `/api/v1/*` mirrors), or `x402` (paid endpoints)
- `PLUCK_API_KEY` — optional Pro key, skips per-call payment
- `X402_WALLET_PRIVATE_KEY` — Base wallet key for x402 settlement (never commit this)
- `X402_NETWORK` — `eip155:8453` (Base mainnet)
- `SHOP_API_BASE` / `SHOP_API_KEY` — your own store backend for `product_search` / `order_lookup`

## Extending the local tools

`product_search` and `order_lookup` in `src/server.js` are stubs backed by
sample data. Point them at your Shopify / TikTok Shop / WooCommerce backend
and your agent gets live catalog and order data next to Pluck's research
tools. Add a tool by appending one entry to the `TOOLS` array — the MCP
`tools/list` and `tools/call` handlers pick it up automatically.

## License

MIT — see [LICENSE](LICENSE). Built as an open-source starter template;
Pluck and x402 are trademarks of their respective owners.
