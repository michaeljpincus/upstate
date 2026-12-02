// map.js — draws the county map and keeps track of which counties are selected.
//
// Other files can use two things from here (that's what "export" means):
//   setUpMap()            — loads the map onto the page
//   getSelectedCounties() — returns the selected county IDs, like [0, 14, 27]

import { COUNTIES } from "./counties.js";

// selected[5] is true when county 5 is selected. Everything starts unselected.
const selected = [];
for (let i = 0; i < COUNTIES.length; i++) {
  selected.push(false);
}

// Paintbrush state
let isPainting = false; // is the mouse button / finger currently held down?
let paintMode = "add";  // "add" paints counties on, "remove" erases them

// Becomes true after the user votes, so the selection can't change anymore.
let isLocked = false;

// Extra text shown after a county's name when hovering, e.g. "87% said upstate".
// Empty until results are showing.
let countyDetails = [];

// Which county the tooltip is currently describing (null = none), so we only
// rebuild its text when the mouse moves onto a different county.
let tooltipCountyId = null;

// Which part of the drawing the NYC box shows: "left top width height",
// in the same units as counties.svg (the full map is 900 wide, 687 tall).
const NYC_VIEW = "615 610 90 80";


// ---------------------------------------------------------------------------
// Loading the map
// ---------------------------------------------------------------------------
export async function setUpMap() {
  // 1. Download counties.svg as text.
  const response = await fetch("counties.svg");
  if (!response.ok) {
    throw new Error("Could not load counties.svg");
  }
  const svgText = await response.text();

  // 2. Put it on the page twice: the full map, and a copy for the NYC box.
  document.getElementById("main-map").innerHTML = svgText;
  document.getElementById("nyc-map").innerHTML = svgText;

  // 3. Zoom the copy in on NYC. The shapes don't change; we just tell this
  //    copy to show a small window of the drawing, scaled up to fit its box.
  const nycSvg = document.querySelector("#nyc-map svg");
  nycSvg.setAttribute("viewBox", NYC_VIEW);
  nycSvg.removeAttribute("id"); // ids must be unique on a page

  // 4. Every county shape now exists twice. Give each one a data-county
  //    attribute holding its ID, so we can find both copies at once.
  const shapes = document.querySelectorAll(".county");
  for (let i = 0; i < shapes.length; i++) {
    const shape = shapes[i];
    const countyId = shape.id.replace("county-", ""); // "county-14" -> "14"
    shape.setAttribute("data-county", countyId);
    shape.removeAttribute("id");
  }

  // 5. Start listening for clicks, drags and button presses.
  listenForEvents();
  updateSelectedCount();

  // 6. Keep the voting page still on phones, checking again whenever the
  //    page or the window changes size (e.g. the Turnstile box appears).
  const observer = new ResizeObserver(updatePageScrolling);
  observer.observe(document.querySelector("main"));
  window.addEventListener("resize", updatePageScrolling);
  updatePageScrolling();
}

// On phones, the page doesn't scroll until after voting. The exception is a
// screen too short to fit the whole voting form: that has to scroll, or those
// people could never reach the Submit button. (style.css does the rest, and
// ignores this on wide screens.)
function updatePageScrolling() {
  const form = document.getElementById("vote-section");
  const formBottom = form.getBoundingClientRect().bottom + window.scrollY;
  const fits = formBottom <= document.documentElement.clientHeight;
  const noScroll = !isLocked && fits;

  if (noScroll && window.scrollY > 0) {
    window.scrollTo(0, 0);
  }
  document.documentElement.classList.toggle("no-scroll", noScroll);
}


// ---------------------------------------------------------------------------
// Events: "when the user does X, run function Y"
// Pointer events cover mouse, finger and pen, so we only write this once.
// ---------------------------------------------------------------------------
function listenForEvents() {
  const mapArea = document.getElementById("map-area");

  mapArea.addEventListener("pointerdown", startPainting);
  // "passive: false" is what allows blockScrolling to stop the page scrolling.
  mapArea.addEventListener("touchstart", blockScrolling, { passive: false });
  mapArea.addEventListener("touchend", blockDoubleTapZoom, { passive: false });
  document.addEventListener("pointermove", keepPainting);
  document.addEventListener("pointerup", stopPainting);
  document.addEventListener("pointercancel", stopPainting);

  mapArea.addEventListener("pointerover", showHoveredCountyName);
  mapArea.addEventListener("pointerleave", clearHoveredCountyName);

  mapArea.addEventListener("pointermove", moveTooltip);
  mapArea.addEventListener("pointerleave", hideTooltip);

  document.getElementById("select-all-button").addEventListener("click", selectAll);
  document.getElementById("clear-button").addEventListener("click", clearAll);
}

// On phones, a touch that starts on a county shouldn't scroll the page.
// After voting there's nothing to paint, so scrolling works everywhere.
// (style.css also says this with touch-action, but not every phone browser
// follows touch-action on shapes inside an SVG.)
function blockScrolling(event) {
  if (isLocked) {
    return; // after voting, the whole page scrolls, map included
  }
  if (getCountyId(event.target) !== null && event.cancelable) {
    event.preventDefault();
  }
}

// Tapping twice quickly would zoom the page in, which is easy to do by accident
// when picking counties. Nothing in the map uses "click", so this is safe.
// (A backup for touch-action in style.css, like blockScrolling above.)
function blockDoubleTapZoom(event) {
  if (event.cancelable) {
    event.preventDefault();
  }
}

// Pressed down on the map.
function startPainting(event) {
  const countyId = getCountyId(event.target);
  if (countyId === null) {
    return; // pressed on empty space, not a county
  }

  // After voting, tapping a county just shows its name and numbers
  // (phones have no hover, so this is how they see the details).
  if (isLocked) {
    showCountyName(countyId);
    return;
  }

  event.preventDefault(); // stop the browser from starting a text selection

  // The first county decides what this drag does:
  // starting on an unselected county paints ON, a selected one erases OFF.
  isPainting = true;
  if (selected[countyId]) {
    paintMode = "remove";
  } else {
    paintMode = "add";
  }

  paintCounty(countyId);
}

// Moved anywhere on the page. Only matters while painting.
function keepPainting(event) {
  if (!isPainting) {
    return;
  }

  // Ask the browser what's under the pointer right now. This works the same
  // for a mouse and a finger (on phones, event.target would stay stuck on
  // the county where the finger first touched down).
  const elementUnderPointer = document.elementFromPoint(event.clientX, event.clientY);
  const countyId = getCountyId(elementUnderPointer);
  if (countyId === null) {
    return;
  }

  paintCounty(countyId);
  showCountyName(countyId); // so phone users can see where their finger is
}

// Let go (anywhere on the page).
function stopPainting() {
  isPainting = false;
}

function paintCounty(countyId) {
  if (paintMode === "add") {
    setCountySelected(countyId, true);
  } else {
    setCountySelected(countyId, false);
  }
}


// ---------------------------------------------------------------------------
// Changing a county's selection
// ---------------------------------------------------------------------------
function setCountySelected(countyId, isSelected) {
  if (selected[countyId] === isSelected) {
    return; // already that way, nothing to do
  }
  selected[countyId] = isSelected;

  // Update both copies of the shape (main map + NYC box).
  // The CSS colors anything with the "selected" class.
  const shapes = document.querySelectorAll('[data-county="' + countyId + '"]');
  for (let i = 0; i < shapes.length; i++) {
    if (isSelected) {
      shapes[i].classList.add("selected");
    } else {
      shapes[i].classList.remove("selected");
    }
  }

  updateSelectedCount();
}

function selectAll() {
  if (isLocked) {
    return;
  }
  for (let i = 0; i < COUNTIES.length; i++) {
    setCountySelected(i, true);
  }
}

function clearAll() {
  if (isLocked) {
    return;
  }
  for (let i = 0; i < COUNTIES.length; i++) {
    setCountySelected(i, false);
  }
}

// Called after a vote is saved: freezes the map and greys out the buttons.
export function lockMap() {
  isLocked = true;
  isPainting = false;
  document.getElementById("map-area").classList.add("locked");
  updatePageScrolling(); // the page can scroll now
  document.getElementById("select-all-button").disabled = true;
  document.getElementById("clear-button").disabled = true;
}

// Colors the map for results.
//   percents[i] — 0 to 100, or -1 meaning "no votes yet"
//   details[i]  — text shown when hovering county i
//
// This doesn't pick any colors itself. It hands each county its percentage
// as a CSS variable called --percent, and style.css turns that into a color.
export function showResultsOnMap(percents, details) {
  countyDetails = details;
  tooltipCountyId = null; // make the tooltip rebuild its text with the new numbers

  for (let countyId = 0; countyId < COUNTIES.length; countyId++) {
    const shapes = document.querySelectorAll('[data-county="' + countyId + '"]');

    for (let i = 0; i < shapes.length; i++) {
      const shape = shapes[i];

      // Take off whatever color class it had before (from picking, or a previous view)...
      shape.classList.remove("selected", "has-result", "no-data");

      // ...and put on the new one.
      if (percents[countyId] === -1) {
        shape.classList.add("no-data");
      } else {
        shape.classList.add("has-result");
        shape.style.setProperty("--percent", percents[countyId]);
      }
    }
  }
}

export function getSelectedCounties() {
  const ids = [];
  for (let i = 0; i < selected.length; i++) {
    if (selected[i]) {
      ids.push(i);
    }
  }
  return ids;
}


// ---------------------------------------------------------------------------
// Text above the map
// ---------------------------------------------------------------------------
function updateSelectedCount() {
  const count = getSelectedCounties().length;
  let text = count + " counties selected";
  if (count === 1) {
    text = "1 county selected";
  }
  document.getElementById("selected-count").textContent = text;
}

function showHoveredCountyName(event) {
  const countyId = getCountyId(event.target);
  if (countyId === null) {
    return;
  }

  // In results mode the hovered county gets a thick outline (see style.css),
  // so make sure it's drawn on top of its neighbors.
  // (Not for fingers: they don't get the outline.)
  if (isLocked && event.pointerType !== "touch") {
    bringToFront(event.target);
  }
  showCountyName(countyId);
}

// ---------------------------------------------------------------------------
// The tooltip: a small box that follows the mouse on desktop.
// (Phones have no mouse, so they use the #hover-name line instead, and
// style.css hides that line on computers with a mouse.)
// ---------------------------------------------------------------------------
function moveTooltip(event) {
  if (event.pointerType !== "mouse") {
    return;
  }

  const countyId = getCountyId(event.target);
  if (countyId === null) {
    hideTooltip();
    return; // the mouse is over empty space, not a county
  }

  const tooltip = document.getElementById("map-tooltip");

  // 1. Fill in the text, but only if this is a different county than last time.
  if (countyId !== tooltipCountyId) {
    tooltipCountyId = countyId;
    tooltip.textContent = ""; // clear the old text

    const nameLine = document.createElement("strong");
    nameLine.textContent = COUNTIES[countyId] + " County";
    tooltip.appendChild(nameLine);

    if (countyDetails.length > 0) {
      const detailsLine = document.createElement("span");
      detailsLine.textContent = countyDetails[countyId];
      tooltip.appendChild(detailsLine);
    }
  }
  tooltip.hidden = false;

  // 2. Place it just below and to the right of the mouse...
  let left = event.clientX + 14;
  let top = event.clientY + 14;

  // ...unless that would push it off the edge of the window, then flip it
  // to the other side of the mouse. (offsetWidth = the tooltip's width.)
  if (left + tooltip.offsetWidth > window.innerWidth - 8) {
    left = event.clientX - tooltip.offsetWidth - 14;
  }
  if (top + tooltip.offsetHeight > window.innerHeight - 8) {
    top = event.clientY - tooltip.offsetHeight - 14;
  }

  tooltip.style.left = left + "px";
  tooltip.style.top = top + "px";
}

function hideTooltip() {
  document.getElementById("map-tooltip").hidden = true;
  tooltipCountyId = null;
}

// SVG has no z-index: shapes are drawn in the order they appear, so later
// shapes cover earlier ones. Moving a shape to the end of the list makes it
// drawn last — on top — so neighbors can't hide part of its outline.
function bringToFront(shape) {
  const parent = shape.parentNode;
  if (parent.lastElementChild !== shape) {
    parent.appendChild(shape); // appendChild on a shape that's already there MOVES it to the end
  }
}

function clearHoveredCountyName(event) {
  // Only for a mouse. On phones, lifting your finger also counts as "leaving",
  // which would erase the name the moment it appeared.
  if (event.pointerType !== "mouse") {
    return;
  }
  document.getElementById("hover-name").textContent = "";
}

function showCountyName(countyId) {
  let text = COUNTIES[countyId] + " County";
  if (countyDetails.length > 0) {
    text = text + ": " + countyDetails[countyId];
  }
  document.getElementById("hover-name").textContent = text;
}


// ---------------------------------------------------------------------------
// Given any element on the page, return its county ID as a number,
// or null if it isn't a county shape.
// ---------------------------------------------------------------------------
function getCountyId(element) {
  if (element === null) {
    return null;
  }
  const value = element.getAttribute("data-county");
  if (value === null) {
    return null;
  }
  return Number(value);
}
