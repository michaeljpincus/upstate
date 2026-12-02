// config.js — settings that differ between testing on your computer and the
// live site. The page works out which one it's on by itself, so you never
// have to switch these back and forth.

// ---- Fill these in during step 6 (go-live instructions) ----
const LIVE_API_URL = "https://upstate-api.michaeljpincus.workers.dev";
const LIVE_TURNSTILE_SITE_KEY = "0x4AAAAAAGc7qToAqqNXkqXO";
// ------------------------------------------------------------

// Cloudflare's official always-pass TEST key. It works on any address,
// including localhost, so you can test voting without a real key.
const TEST_TURNSTILE_SITE_KEY = "1x00000000000000000000AA";

// Which computer is the page being served from?
//   "localhost" / "127.0.0.1"           -> this computer
//   "192.168.x.x" / "10.x.x.x"          -> this computer, seen from your phone on Wi-Fi
//   anything else (like you.github.io)  -> the live site
const host = window.location.hostname;
const isLocal =
  host === "localhost" ||
  host === "127.0.0.1" ||
  host.startsWith("192.168.") ||
  host.startsWith("10.");

let apiUrl = LIVE_API_URL;
let turnstileSiteKey = LIVE_TURNSTILE_SITE_KEY;

if (isLocal) {
  // The local Worker (`npx wrangler dev`) runs on the same computer as the
  // page, on port 8787. Using `host` instead of "localhost" means this also
  // works when you open the page on your phone via your Mac's Wi-Fi address.
  apiUrl = "http://" + host + ":8787";
  turnstileSiteKey = TEST_TURNSTILE_SITE_KEY;
}

export const API_URL = apiUrl;
export const TURNSTILE_SITE_KEY = turnstileSiteKey;
