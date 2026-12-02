// vote.js — the "Where are you from?" dropdown and sending the vote to the Worker.

import { COUNTIES, OUTSIDE_NY } from "./counties.js";
import { API_URL } from "./config.js";
import { getSelectedCounties, lockMap } from "./map.js";
import { showResults } from "./results.js";


// ---------------------------------------------------------------------------
// Setting up the form
// ---------------------------------------------------------------------------
export function setUpVoting() {
  fillOriginDropdown();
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

  // 2. Package the vote exactly the way the Worker expects it.
  const vote = {
    origin: Number(originText), // the dropdown gives text like "23"; the Worker wants the number 23
    counties: counties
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
    return;
  }

  if (!response.ok) {
    // Problem #2: the server answered, but said no (bad vote, daily limit, etc).
    // Our Worker always includes a readable "error" message.
    showMessage(data.error);
    setButtonBusy(false);
    return;
  }

  // 5. Success! Freeze the map and switch to the results.
  lockMap();
  showResults(data.tallies, vote.origin);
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
