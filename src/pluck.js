// Pluck client: free preview mirrors, Pro key, or x402 pay-per-call.
//
// Modes (PLUCK_MODE):
//   mock  - offline sample data, no network (default)
//   free  - Pluck free /api/v1/* preview mirrors, no key, no wallet
//   x402  - paid /api/x402/* endpoints; a 402 challenge is parsed and handed
//           to payChallenge(), which you wire to a signer such as @x402/fetch
//
// If PLUCK_API_KEY is set it is sent as the x-pluck-key header and per-call
// payment is skipped in any mode.

const API_BASE = process.env.PLUCK_API_BASE || "https://plucklive.com";
const MODE = process.env.PLUCK_MODE || "mock";
const API_KEY = process.env.PLUCK_API_KEY || "";

const MOCK = {
  score_tiktok_hook: { score: 1.67, scale: "0-3", verdict: "solid hook, tighten the first 2 seconds", mock: true },
  audit_product_url: { url: "https://example.com/product", title_ok: true, price_found: true, issues: ["no social proof above the fold"], mock: true },
};

/** Parse an x402 v2 challenge from a 402 response (header or JSON body). */
export function parseX402Challenge(headers, bodyText) {
  const header = headers?.get?.("payment-required");
  if (header) {
    try {
      return JSON.parse(Buffer.from(header, "base64").toString("utf8"));
    } catch { /* fall through to body */ }
  }
  try {
    const body = JSON.parse(bodyText);
    return body.accepts ? body : null;
  } catch {
    return null;
  }
}

/**
 * Payment placeholder. Wire this to a real signer to settle paid calls, e.g.:
 *
 *   npm install @x402/fetch viem
 *   import { wrapFetchWithPayment } from "@x402/fetch";
 *   const fetchWithPay = wrapFetchWithPayment(fetch, walletClient);
 *
 * It receives the parsed challenge (price, asset, pay-to address, network)
 * and must return a PAYMENT-SIGNATURE header value for the retry request.
 * Throwing here is safe: the caller surfaces the unpaid challenge instead.
 */
export async function payChallenge(challenge) {
  const accept = challenge?.accepts?.[0];
  throw new Error(
    `x402 payment not wired up. Challenge asks ${accept?.amount ?? "?"} atomic units ` +
    `on ${accept?.network ?? process.env.X402_NETWORK ?? "eip155:8453"} ` +
    `to ${accept?.payTo ?? "?"}. Set PLUCK_API_KEY, use PLUCK_MODE=free, ` +
    `or implement payChallenge() in src/pluck.js with @x402/fetch.`
  );
}

async function callPluck(path, params = {}) {
  const url = new URL(path, API_BASE);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  const headers = API_KEY ? { "x-pluck-key": API_KEY } : {};
  const res = await fetch(url, { headers });
  const text = await res.text();
  if (res.status === 402) {
    const challenge = parseX402Challenge(res.headers, text);
    const signature = await payChallenge(challenge);
    const retry = await fetch(url, { headers: { ...headers, "PAYMENT-SIGNATURE": signature } });
    return retry.json();
  }
  if (!res.ok) throw new Error(`Pluck ${path} -> HTTP ${res.status}: ${text.slice(0, 200)}`);
  try { return JSON.parse(text); } catch { return { raw: text }; }
}

export async function scoreTiktokHook(hook) {
  if (MODE === "mock") return { hook, ...MOCK.score_tiktok_hook };
  const path = MODE === "x402" ? "/api/x402/score-tiktok-hook" : "/api/v1/score-tiktok-hook";
  return callPluck(path, { hook });
}

export async function auditProductUrl(url) {
  if (MODE === "mock") return { ...MOCK.audit_product_url, url };
  const path = MODE === "x402" ? "/api/x402/audit-product-url" : "/api/v1/audit-product-url";
  return callPluck(path, { url });
}
