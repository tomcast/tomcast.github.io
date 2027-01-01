// The instrument panel: a tachometer, a speedometer, an odometer and the best
// distance. Also the gear selector, which shows how many lives are left.
// game.js calls updateDash once per frame.

const MPH_PER_ROAD_SPEED = 20; // the top road speed, 6 stripes per second, reads 120 mph
const RPM_IDLE = 900; // engine started, car stopped
const RPM_TOP = 7000; // at the top road speed
const NEEDLE_RATE = 10; // how quickly needles catch up; higher is snappier
const DIAL_SWEEP = 130; // degrees from straight up to each end of a dial

const dash = document.getElementById("dash");

// Draws a dial's marks and returns a function that points its needle at a value.
// Numbers go at every step, with one small mark halfway between. The marks are red
// from redFrom up.
function buildDial(id, { max, step, redFrom = Infinity }) {
  const dial = document.getElementById(id);
  const angleOf = (value) => (value / max) * 2 * DIAL_SWEEP - DIAL_SWEEP;
  // A spot on the dial, whose middle is 0, 0.
  const spot = (value, radius) => {
    const angle = (angleOf(value) * Math.PI) / 180;
    return `${(radius * Math.sin(angle)).toFixed(2)} ${(-radius * Math.cos(angle)).toFixed(2)}`;
  };

  let marks = "";
  for (let value = 0; value <= max; value += step / 2) {
    const isNumbered = value % step === 0;
    const red = value >= redFrom ? " red" : "";
    marks += `<path class="mark${red}" d="M${spot(value, 45)}L${spot(value, isNumbered ? 38 : 42)}"/>`;
    if (isNumbered) marks += `<text class="number${red}" transform="translate(${spot(value, 30)})">${value}</text>`;
  }
  dial.querySelector(".marks").innerHTML = marks;

  const needle = dial.querySelector(".needle");
  let shown = "";
  return (value) => {
    const angle = angleOf(clamp(value, 0, max)).toFixed(1);
    if (angle === shown) return;
    shown = angle;
    needle.setAttribute("transform", `rotate(${angle})`);
  };
}

const showSpeed = buildDial("speedometer", { max: 140, step: 20 });
const showRpm = buildDial("tachometer", { max: 8, step: 1, redFrom: 7 }); // in thousands

// ---- Odometer ----
const odometerDigits = [...document.querySelectorAll("#odometer i")]; // the last is tenths
let shownTenths = -1;
let tripStart = 0; // road.distance when this drive started

function milesDriven() {
  return ((road.distance - tripStart) * MPH_PER_ROAD_SPEED) / 3600;
}

function showMiles(miles) {
  const tenths = Math.floor(miles * 10);
  if (tenths === shownTenths) return;
  shownTenths = tenths;
  const digits = String(tenths % 10 ** odometerDigits.length).padStart(odometerDigits.length, "0");
  odometerDigits.forEach((digit, i) => (digit.textContent = digits[i]));
}

// ---- Best distance ----
// Kept in the browser between visits. It counts up live while this drive is the best.
const BEST_KEY = "nightly-drive-best-miles";
const BEST_HOLD = 800; // milliseconds to hold the button to clear it

const best = document.getElementById("best");
const bestMiles = document.getElementById("best-miles");
const bestReset = document.getElementById("best-reset");
let bestDistance = loadBest(); // miles
let bestToBeat = bestDistance; // what it was when this drive started

// Storage can be turned off in the browser; then the best only lasts until a reload.
function loadBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest() {
  try {
    localStorage.setItem(BEST_KEY, bestDistance);
  } catch {}
}
window.addEventListener("pagehide", saveBest);

// Starts the distance over. Call this as each drive starts.
function startTrip() {
  saveBest();
  bestToBeat = bestDistance;
  tripStart = road.distance;
}

function isRecord() {
  return milesDriven() > bestToBeat;
}

// Chill mode, in game.js, doesn't count toward the best.
function updateBest() {
  if (!isChill) bestDistance = Math.max(bestDistance, milesDriven());
  // Rounded down, to match the odometer
  const text = (Math.floor(bestDistance * 10) / 10).toFixed(1);
  if (bestMiles.textContent !== text) bestMiles.textContent = text;
  best.classList.toggle("record", !isChill && isRecord());
}

// Clears the best, like a trip meter. This drive still counts toward the next one.
function clearBest() {
  bestDistance = 0;
  bestToBeat = 0;
  saveBest();
}

let holdTimer = 0;
function startHold() {
  clearTimeout(holdTimer);
  holdTimer = setTimeout(clearBest, BEST_HOLD);
}
function endHold() {
  clearTimeout(holdTimer);
}
bestReset.addEventListener("pointerdown", startHold);
for (const type of ["pointerup", "pointerleave", "pointercancel", "keyup", "blur"]) {
  bestReset.addEventListener(type, endHold);
}
bestReset.addEventListener("keydown", (e) => {
  if (e.code !== "Enter" && e.code !== "Space") return;
  e.preventDefault();
  e.stopPropagation(); // Space would start the road
  if (!e.repeat) startHold();
});
// Don't let a click focus the button, so Space keeps controlling the road.
dash.addEventListener("mousedown", (e) => e.preventDefault());

// ---- Gear selector ----
const shifter = document.getElementById("shifter");
const gears = document.getElementById("gears");

// Adds a label for each gear: the highest at the top, down to R.
function buildGears(highest) {
  for (let gear = highest; gear >= 0; gear--) {
    const label = document.createElement("i");
    label.textContent = gear || "R";
    label.classList.toggle("reverse", gear === 0);
    gears.append(label);
  }
}

// 0 is R.
function showGear(gear) {
  const down = gears.children.length - 1 - gear; // places below the top
  [...gears.children].forEach((label, i) => label.classList.toggle("on", i === down));
  shifter.style.setProperty("--down", down);
  shifter.setAttribute("aria-label", `Gear ${gear || "R"}: ${gear} lives left`);
}

// ---- Every frame ----
let rpm = 0;

// enginePitch is null until the engine starts, then 0 when stopped to 1 at top speed.
function updateDash(dt, enginePitch) {
  const targetRpm = enginePitch === null ? 0 : RPM_IDLE + (RPM_TOP - RPM_IDLE) * enginePitch;
  rpm += (targetRpm - rpm) * Math.min(1, NEEDLE_RATE * dt);
  showRpm(rpm / 1000);
  showSpeed(road.speed * MPH_PER_ROAD_SPEED);
  showMiles(milesDriven());
  updateBest();
}
