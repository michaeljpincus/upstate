// app.js — the starting point. index.html loads this file, and it gets
// everything else going.

import { setUpMap } from "./map.js";
import { setUpVoting } from "./vote.js";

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

  setUpVoting();
}

start();
