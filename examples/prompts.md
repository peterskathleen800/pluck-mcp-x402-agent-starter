# Example agent prompts

With `mcp.json` loaded in Claude Code or Cursor, try:

1. "Search our catalog for serums under $30, then score three TikTok hooks for the best seller."
2. "Audit https://your-shop.example/products/serum and list the top 3 conversion fixes."
3. "Order ORD-1001 — where is it, and draft a friendly shipping update for the customer."
4. "Use Pluck to extract the product data from this Shopify URL and compare it with our listing."

Tools used: `product_search` and `order_lookup` run locally from this repo;
`score_tiktok_hook` and `audit_product_url` call Pluck (free mirror by
default, x402 pay-per-call when `PLUCK_MODE=x402`).
