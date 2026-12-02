// results.js — shows how people voted, as map colors and as a list.
//
// Everything is worked out here in the browser from the 63 rows the Worker
// sent back, so switching between views never needs another server request.

import { COUNTIES, OUTSIDE_NY } from "./counties.js";
import { API_URL } from "./config.js";
import { showResultsOnMap } from "./map.js";

// All 63 rows from the Worker, saved so we can re-add them for each view.
let allTallies = [];


// ---------------------------------------------------------------------------
// Switching the page into results mode. Called once, right after voting.
//   tallies  — the rows the Worker sent back
//   myOrigin — where this person said they're from (0-62)
// ---------------------------------------------------------------------------
export function showResults(tallies, myOrigin) {
  allTallies = tallies;

  // Swap the picking controls for the results controls.
  document.getElementById("pick-toolbar").hidden = true;
  document.getElementById("vote-section").hidden = true;
  document.getElementById("results-controls").hidden = false;
  document.getElementById("results-list").hidden = false;
  document.getElementById("intro").textContent =
    "Thanks, your vote is in! Here's where people think upstate is.";

  fillViewDropdown(myOrigin);
  document.getElementById("view-select").addEventListener("change", updateResults);
  updateResults();

  // The Submit button was below the map, so scroll back up to the results.
  window.scrollTo({ top: 0, behavior: "smooth" });
}


// ---------------------------------------------------------------------------
// For people who already voted on an earlier visit: download the latest
// results and go straight to them. Returns true if it worked.
// ---------------------------------------------------------------------------
export async function loadResultsForReturningVoter(myOrigin) {
  let response;
  let data;
  try {
    response = await fetch(API_URL + "/results");
    data = await response.json();
  } catch (error) {
    return false; // couldn't reach the server
  }

  if (!response.ok) {
    return false; // the server answered with an error (e.g. the daily limit)
  }

  showResults(data.tallies, myOrigin);
  document.getElementById("intro").textContent =
    "Welcome back! Here's where people think upstate is.";
  return true;
}


// ---------------------------------------------------------------------------
// The "Show votes from" dropdown.
// Option values: "everyone", "newyorkers", or an origin ID like "23".
// ---------------------------------------------------------------------------
function fillViewDropdown(myOrigin) {
  const select = document.getElementById("view-select");

  addOption(select, "everyone", "Everyone");
  addOption(select, "newyorkers", "All New Yorkers");

  let outsideText = "Outside New York";
  if (myOrigin === OUTSIDE_NY) {
    outsideText = outsideText + " (you)";
  }
  addOption(select, String(OUTSIDE_NY), outsideText);

  for (let i = 0; i < COUNTIES.length; i++) {
    let text = COUNTIES[i] + " County";
    if (i === myOrigin) {
      text = text + " (you)";
    }
    addOption(select, String(i), text);
  }
}

function addOption(select, value, text) {
  const option = document.createElement("option");
  option.value = value;
  option.textContent = text;
  select.appendChild(option);
}


// ---------------------------------------------------------------------------
// Redraws everything for whatever the dropdown says. Runs when results first
// appear, and again every time the dropdown changes.
// ---------------------------------------------------------------------------
function updateResults() {
  const choice = document.getElementById("view-select").value;
  const group = addUpGroup(choice);

  // Work out each county's percentage and hover text.
  // A percentage of -1 means "nobody in this group has voted yet".
  const percents = [];
  const details = [];

  for (let i = 0; i < COUNTIES.length; i++) {
    if (group.voters === 0) {
      percents.push(-1);
      details.push("no votes from this group yet");
    } else {
      const percent = Math.round((group.counts[i] / group.voters) * 100);
      percents.push(percent);
      details.push(percent + "% said upstate (" + group.counts[i] + " of " + group.voters + ")");
    }
  }

  showResultsOnMap(percents, details);
  updateSummary(choice, group.voters);
  updateTable(group, percents);
}

// Adds up the rows that belong to the chosen group, giving one combined
// row: { voters: 120, counts: [98, 4, 0, ...] }
function addUpGroup(choice) {
  let voters = 0;
  const counts = [];
  for (let i = 0; i < COUNTIES.length; i++) {
    counts.push(0);
  }

  for (let r = 0; r < allTallies.length; r++) {
    const row = allTallies[r];

    if (isRowInGroup(row.origin, choice)) {
      voters = voters + row.voters;
      for (let i = 0; i < COUNTIES.length; i++) {
        counts[i] = counts[i] + row.counts[i];
      }
    }
  }

  return { voters: voters, counts: counts };
}

// Does the row for this origin belong in the chosen group?
function isRowInGroup(origin, choice) {
  if (choice === "everyone") {
    return true;
  }
  if (choice === "newyorkers") {
    return origin !== OUTSIDE_NY;
  }
  return origin === Number(choice); // a single origin, like "23"
}


// ---------------------------------------------------------------------------
// The line of text under the dropdown, e.g. "Based on 1,234 votes from everyone."
// ---------------------------------------------------------------------------
function updateSummary(choice, voters) {
  const groupName = getGroupName(choice);

  let text = "";
  if (voters === 0) {
    text = "No votes from " + groupName + " yet. Try another group, or share the link!";
  } else if (voters === 1) {
    text = "Based on 1 vote from " + groupName + ".";
  } else {
    // toLocaleString() adds commas: 1234 -> "1,234"
    text = "Based on " + voters.toLocaleString() + " votes from " + groupName + ".";
  }

  document.getElementById("results-summary").textContent = text;
}

// The words to use for each group in a sentence.
function getGroupName(choice) {
  if (choice === "everyone") {
    return "everyone";
  }
  if (choice === "newyorkers") {
    return "all New Yorkers";
  }
  if (Number(choice) === OUTSIDE_NY) {
    return "people outside New York";
  }
  return "people from " + COUNTIES[Number(choice)] + " County";
}


// ---------------------------------------------------------------------------
// The list of every county, most "upstate" first.
// ---------------------------------------------------------------------------
function updateTable(group, percents) {
  const body = document.getElementById("results-table-body");
  body.textContent = ""; // remove the old rows

  // Make one small object per county so we can sort them together.
  const rows = [];
  for (let i = 0; i < COUNTIES.length; i++) {
    rows.push({ name: COUNTIES[i], percent: percents[i], count: group.counts[i] });
  }

  // sort() needs to know how to compare two rows. Returning a positive number
  // means "b goes first", so bigger percentages end up at the top.
  rows.sort(function (a, b) {
    return b.percent - a.percent;
  });

  for (let i = 0; i < rows.length; i++) {
    const tr = document.createElement("tr");
    addCell(tr, rows[i].name);
    if (group.voters === 0) {
      addCell(tr, "–");
    } else {
      addCell(tr, rows[i].percent + "%");
    }
    addCell(tr, String(rows[i].count));
    body.appendChild(tr);
  }
}

function addCell(tr, text) {
  const td = document.createElement("td");
  td.textContent = text;
  tr.appendChild(td);
}
