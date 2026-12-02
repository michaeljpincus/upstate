// vote.js — the "Where are you from?" dropdown, the anti-bot check, and
// sending the vote to the Worker.

import { COUNTIES, OUTSIDE_NY } from "./counties.js";
import { API_URL, TURNSTILE_SITE_KEY } from "./config.js";
import { getSelectedCounties, lockMap } from "./map.js";
import { showResults } from "./results.js";

// Turnstile (Cloudflare's "are you human?" check) state.
let turnstileWidgetId = null; // which widget on the page is ours
let turnstileToken = null;    // the proof-you're-human token, once Turnstile gives us one

// Where we remember, in this browser, that this person already voted.
const SAVED_VOTE_KEY = "upstate-voted-origin";


// ---------------------------------------------------------------------------
// Setting up the form
// ---------------------------------------------------------------------------
export function setUpVoting() {
  fillOriginDropdown();
  setUpBotCheck();
  document.getElementById("submit-button").addEventListener("click", submitVote);
}

// Builds the dropdown's choices. Each <option> has:
//   value — what the code reads (our ID number, as text)
//   text  — what the person sees
function fillOriginDropdown() {
  const select = document.getElementById("origin-select");

  addOption(select, "", "Choose one…");
  addOption(select, String(OUTSIDE_NY), "I'm not from New York");

  for (let i = 0; i < COUNTIES.length; i++) {
    addOption(select, String(i), COUNTIES[i] + " County");
  }
}

function addOption(select, value, text) {
  const option = document.createElement("option");
  option.value = value;
  option.textContent = text;
  select.appendChild(option);
}


// ---------------------------------------------------------------------------
// The anti-bot check
//
// index.html loads Cloudflare's Turnstile script, which creates a global
// object called window.turnstile. We ask it to put its widget in
// #turnstile-box. Most people never see anything: Turnstile checks quietly
// in the background and only shows a checkbox if it's unsure.
// ---------------------------------------------------------------------------
function setUpBotCheck() {
  // If an ad blocker (or a bad connection) stopped the script from loading,
  // window.turnstile won't exist, and voting can't work.
  if (!window.turnstile) {
    showMessage("The anti-spam check couldn't load. Try turning off ad blockers and refreshing.");
    return;
  }

  turnstileWidgetId = window.turnstile.render("#turnstile-box", {
    sitekey: TURNSTILE_SITE_KEY,
    theme: "dark",
    appearance: "interaction-only", // only show up if it needs the person to click something

    // Turnstile calls this when it's satisfied, handing us the token.
    // (Tokens expire after 5 minutes; Turnstile then quietly gets a new one
    // and calls this again, so we always keep the newest.)
    callback: function (token) {
      turnstileToken = token;
    },

    // Called if something goes wrong inside the widget.
    "error-callback": function () {
      turnstileToken = null;
    }
  });
}

// Each token works only once. After any attempt that didn't succeed, ask
// Turnstile for a fresh one so the person can try again.
function resetBotCheck() {
  turnstileToken = null;
  if (window.turnstile && turnstileWidgetId !== null) {
    window.turnstile.reset(turnstileWidgetId);
  }
}


// ---------------------------------------------------------------------------
// Sending the vote
// ---------------------------------------------------------------------------
async function submitVote() {
  const counties = getSelectedCounties();
  const originText = document.getElementById("origin-select").value;

  // 1. Check the form is complete before bothering the server.
  //    (The Worker checks everything again — we can't trust the browser —
  //    but checking here gives people a faster, friendlier message.)
  if (counties.length === 0) {
    showMessage("Pick at least one county on the map first.");
    return;
  }
  if (originText === "") {
    showMessage("Tell us where you're from first.");
    return;
  }
  if (turnstileToken === null) {
    if (!window.turnstile) {
      // The check never loaded, so waiting won't help.
      showMessage("The anti-spam check couldn't load. Try turning off ad blockers and refreshing.");
    } else {
      showMessage("Just a moment — we're checking you're not a bot. Try again in a few seconds.");
    }
    return;
  }

  // 2. Package the vote exactly the way the Worker expects it.
  const vote = {
    origin: Number(originText), // the dropdown gives text like "23"; the Worker wants the number 23
    counties: counties,
    token: turnstileToken       // proof from Turnstile that a person sent this
  };

  // 3. Stop double-clicks from sending the same vote twice.
  setButtonBusy(true);
  showMessage("");

  // 4. Send it. Two different things can go wrong, so there are two checks.
  let response;
  let data;
  try {
    response = await fetch(API_URL + "/vote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(vote) // turns the object into JSON text
    });
    data = await response.json(); // turns the JSON text in the reply back into an object
  } catch (error) {
    // Problem #1: we never got a proper answer (offline, server down, etc).
    showMessage("Couldn't reach the server. Check your connection and try again.");
    setButtonBusy(false);
    resetBotCheck();
    return;
  }

  if (!response.ok) {
    // Problem #2: the server answered, but said no (bad vote, failed bot
    // check, daily limit, etc). Our Worker always includes a readable message.
    showMessage(data.error);
    setButtonBusy(false);
    resetBotCheck();
    return;
  }

  // 5. Success! Remember it, freeze the map and switch to the results.
  saveVote(vote.origin);
  lockMap();
  showResults(data.tallies, vote.origin);
}


// ---------------------------------------------------------------------------
// Remembering that this browser already voted
//
// localStorage is a small notebook each website gets in your browser. It
// survives refreshing and closing the tab. We only write down where the
// person said they're from, so we can mark "(you)" in the results later.
//
// This stops honest people from voting twice by accident. It can't stop a
// determined cheater (they can clear it, or use another browser); that's
// what the Turnstile check is for.
// ---------------------------------------------------------------------------
function saveVote(origin) {
  try {
    localStorage.setItem(SAVED_VOTE_KEY, String(origin));
  } catch (error) {
    // Some private-browsing modes block localStorage. Voting still worked,
    // so just carry on without remembering.
  }
}

// Returns the origin (0-62) this browser voted with, or null if it hasn't voted.
export function getSavedVote() {
  let saved = null;
  try {
    saved = localStorage.getItem(SAVED_VOTE_KEY);
  } catch (error) {
    return null;
  }

  if (saved === null) {
    return null;
  }

  // Double-check it's a sensible number, in case it was edited by hand.
  const origin = Number(saved);
  if (!Number.isInteger(origin) || origin < 0 || origin > OUTSIDE_NY) {
    return null;
  }
  return origin;
}


// ---------------------------------------------------------------------------
// Small helpers for updating the page
// ---------------------------------------------------------------------------
function showMessage(text) {
  document.getElementById("vote-message").textContent = text;
}

function setButtonBusy(isBusy) {
  const button = document.getElementById("submit-button");
  button.disabled = isBusy;
  if (isBusy) {
    button.textContent = "Sending…";
  } else {
    button.textContent = "Submit my vote";
  }
}
