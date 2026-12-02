// app.js — the starting point. index.html loads this file, and it gets
// everything else going.

import { setUpMap, lockMap } from "./map.js";
import { setUpVoting, getSavedVote } from "./vote.js";
import { loadResultsForReturningVoter } from "./results.js";

async function start() {
  const status = document.getElementById("map-status");

  try {
    await setUpMap();
    status.textContent = ""; // map loaded, hide the "Loading map…" message
  } catch (error) {
    status.textContent = "Sorry, the map couldn't load. Try refreshing the page.";
    console.error(error); // details for you, visible in the browser's developer console
    return; // no point setting up voting without a map
  }

  // Has this browser voted before? Then skip straight to the results.
  const savedOrigin = getSavedVote();

  if (savedOrigin === null) {
    setUpVoting(); // first visit: let them vote
    return;
  }

  // Returning voter: hide the voting controls right away (so they don't
  // flash on screen) while the latest results download.
  lockMap();
  document.getElementById("pick-toolbar").hidden = true;
  document.getElementById("vote-section").hidden = true;
  status.textContent = "Loading the latest results…";

  const worked = await loadResultsForReturningVoter(savedOrigin);
  if (worked) {
    status.textContent = "";
  } else {
    status.textContent = "Couldn't load the results right now. Refresh the page to try again.";
  }
}

start();
