// index.js — the Worker (our tiny API)
//
// It answers two kinds of requests:
//   GET  /results  -> sends back every tally in the database
//   POST /vote     -> records one person's vote, then sends back every tally
//
// The website (on GitHub Pages) talks to this Worker. Only the Worker
// talks to the database, so strangers can never touch the database directly.

const NUMBER_OF_COUNTIES = 62; // county IDs are 0 to 61
const OUTSIDE_NY = 62;         // origin ID for "I'm not from New York"


// ---------------------------------------------------------------------------
// The front door. Cloudflare calls this function for every request that
// arrives. `request` describes what came in; `env.DB` is our D1 database.
// ---------------------------------------------------------------------------
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Browsers send this "may I?" request before a POST from another site.
    if (request.method === "OPTIONS") {
      return answerPreflight();
    }

    if (url.pathname === "/results" && request.method === "GET") {
      return handleResults(env);
    }

    if (url.pathname === "/vote" && request.method === "POST") {
      return handleVote(request, env);
    }

    return sendJson({ error: "Not found" }, 404);
  }
};


// ---------------------------------------------------------------------------
// GET /results
// ---------------------------------------------------------------------------
async function handleResults(env) {
  try {
    const tallies = await loadAllTallies(env);
    return sendJson({ tallies: tallies }, 200);
  } catch (error) {
    // Usually this means we hit the free plan's daily limit.
    return sendJson({ error: "The database is busy. Please try again later." }, 503);
  }
}


// ---------------------------------------------------------------------------
// POST /vote
// The website sends something like:
//   { "origin": 23, "counties": [0, 14, 27], "token": "0.AbC..." }
// meaning "I'm from Kings (23) and I think Albany, Erie and Monroe are upstate",
// plus a Turnstile token proving a real person (not a bot) sent it.
// ---------------------------------------------------------------------------
async function handleVote(request, env) {
  // 1. Read the JSON the website sent.
  let vote;
  try {
    vote = await request.json();
  } catch (error) {
    return sendJson({ error: "The vote must be sent as JSON." }, 400);
  }

  // 2. Never trust it. Check every part before going near the database.
  const problem = findProblemWithVote(vote);
  if (problem !== null) {
    return sendJson({ error: problem }, 400);
  }

  // 2b. Ask Cloudflare whether the Turnstile token is real. This comes after
  //     the cheap checks above, so obviously broken votes never cost us a check.
  const botCheckProblem = await checkTurnstileToken(vote.token, request, env);
  if (botCheckProblem !== null) {
    return sendJson({ error: botCheckProblem }, 403); // 403 = "not allowed"
  }

  // 3. Build the UPDATE statement, e.g.
  //    UPDATE tallies SET voters = voters + 1, c0 = c0 + 1, c14 = c14 + 1 WHERE origin = ?
  //    This is only safe because step 2 proved every county is a whole number 0-61.
  let sql = "UPDATE tallies SET voters = voters + 1";
  for (let i = 0; i < vote.counties.length; i++) {
    const countyId = vote.counties[i];
    sql = sql + ", c" + countyId + " = c" + countyId + " + 1";
  }
  sql = sql + " WHERE origin = ?";

  // 4. Run it, then send back fresh results so the website doesn't
  //    need to make a second request.
  try {
    await env.DB.prepare(sql).bind(vote.origin).run();
    const tallies = await loadAllTallies(env);
    return sendJson({ tallies: tallies }, 200);
  } catch (error) {
    return sendJson({ error: "The database is busy. Please try again later." }, 503);
  }
}


// ---------------------------------------------------------------------------
// Checks a vote. Returns a message describing the first problem it finds,
// or null if the vote is fine.
// ---------------------------------------------------------------------------
function findProblemWithVote(vote) {
  if (typeof vote !== "object" || vote === null) {
    return "The vote must be an object.";
  }

  if (!isWholeNumberBetween(vote.origin, 0, OUTSIDE_NY)) {
    return "origin must be a whole number from 0 to 62.";
  }

  if (!Array.isArray(vote.counties)) {
    return "counties must be a list.";
  }

  if (vote.counties.length === 0) {
    return "Pick at least one county.";
  }

  if (vote.counties.length > NUMBER_OF_COUNTIES) {
    return "Too many counties.";
  }

  // alreadySeen[5] becomes true once we've seen county 5, so we can spot repeats.
  const alreadySeen = [];
  for (let i = 0; i < NUMBER_OF_COUNTIES; i++) {
    alreadySeen.push(false);
  }

  for (let i = 0; i < vote.counties.length; i++) {
    const countyId = vote.counties[i];

    if (!isWholeNumberBetween(countyId, 0, NUMBER_OF_COUNTIES - 1)) {
      return "Every county must be a whole number from 0 to 61.";
    }

    if (alreadySeen[countyId]) {
      return "The same county was listed twice.";
    }
    alreadySeen[countyId] = true;
  }

  return null;
}

// ---------------------------------------------------------------------------
// Turnstile: Cloudflare's free "are you a human?" check.
//
// The widget on the website gives each visitor a token. We send that token,
// plus our secret key, to Cloudflare's "siteverify" address, and it tells us
// whether the token is genuine. Each token works only once and expires after
// 5 minutes, so a bot can't reuse one token to vote a thousand times.
//
// Returns a message describing the problem, or null if the check passed.
// ---------------------------------------------------------------------------
async function checkTurnstileToken(token, request, env) {
  // The secret key is NOT in this file (anyone could read it on GitHub).
  // It's stored with Cloudflare as a "secret", and shows up here as env.TURNSTILE_SECRET.
  if (!env.TURNSTILE_SECRET) {
    return "The server isn't set up correctly (missing TURNSTILE_SECRET).";
  }

  if (typeof token !== "string" || token.length === 0 || token.length > 2048) {
    return "Please complete the \"are you human\" check first.";
  }

  let outcome;
  try {
    const reply = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        secret: env.TURNSTILE_SECRET,
        response: token,
        // The visitor's IP address, which Cloudflare adds to every request.
        // It's optional, but helps Turnstile spot suspicious traffic.
        remoteip: request.headers.get("CF-Connecting-IP")
      })
    });
    outcome = await reply.json();
  } catch (error) {
    return "Couldn't run the \"are you human\" check. Please try again.";
  }

  if (outcome.success !== true) {
    return "The \"are you human\" check didn't pass. Please try again.";
  }
  return null;
}

// True only for real numbers like 5 — not "5", not 5.5, not "5; DROP TABLE".
function isWholeNumberBetween(value, min, max) {
  if (!Number.isInteger(value)) {
    return false;
  }
  if (value < min || value > max) {
    return false;
  }
  return true;
}


// ---------------------------------------------------------------------------
// Reads all 63 rows and reshapes each one from
//   { origin: 23, voters: 2, c0: 2, c1: 0, ..., c61: 0 }
// into the easier-to-use
//   { origin: 23, voters: 2, counts: [2, 0, ..., 0] }
// so counts[5] is "how many of these voters picked county 5".
// ---------------------------------------------------------------------------
async function loadAllTallies(env) {
  const result = await env.DB.prepare("SELECT * FROM tallies ORDER BY origin").all();
  const rows = result.results;

  const tallies = [];
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];

    const counts = [];
    for (let i = 0; i < NUMBER_OF_COUNTIES; i++) {
      counts.push(row["c" + i]);
    }

    tallies.push({ origin: row.origin, voters: row.voters, counts: counts });
  }
  return tallies;
}


// ---------------------------------------------------------------------------
// Helpers for sending responses.
//
// "Access-Control-Allow-Origin" (CORS) tells browsers it's OK for a page on a
// different website (your github.io site) to read this API's answers.
// ---------------------------------------------------------------------------
function sendJson(data, status) {
  return new Response(JSON.stringify(data), {
    status: status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*"
    }
  });
}

function answerPreflight() {
  return new Response(null, {
    status: 204, // 204 = "OK, nothing else to say"
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400" // browsers may remember this answer for a day
    }
  });
}
