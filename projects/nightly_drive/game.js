// ---- Tuning: distances in pixels, time in seconds, angles in degrees ----
const ACCELERATION = 1800;
const FRICTION = 1400; // slowdown when no key is held
const MAX_SPEED_X = 600;
const MAX_SPEED_Y = 350;
const MAX_TILT = 8; // lean at full sideways speed
const TILT_RATE = 12; // how quickly the car leans; higher is snappier

// Tire height as a fraction of the screen: 0 is the top, 1 is the bottom.
const START_Y = 0.75;
const MIN_Y = 0.5; // farthest up: halfway
const MAX_Y = 0.95; // farthest down: leaves a 5% buffer

// Road speeds are in stripes per second.
const ROAD_SPEED_MIN = 1.5; // car at MAX_Y (bottom)
const ROAD_SPEED_MAX = 6; // car at MIN_Y (top)
const ROAD_ACCELERATION = 6; // how quickly the road starts, stops and changes speed
const HORIZON = 0.36; // fraction of the screen height; keep it above MIN_Y
// Road widths are fractions of the screen width.
const ROAD_WIDTH_TOP = 0.25; // at the horizon
const ROAD_WIDTH_BOTTOM = 1.1; // at the bottom of the screen
const ROAD_EDGE = 0.94; // where the edge lines start: 0 is mid-road, 1 is the outer edge
const LANE_COUNT = 3;
const LANE_LINE = 0.04; // width of the lines between lanes, on the same scale
// Width of one lane, on the same scale: the space left by the lines, split evenly.
const LANE_WIDTH = (2 * ROAD_EDGE - (LANE_COUNT - 1) * LANE_LINE) / LANE_COUNT;
const CAR_LANE_SHARE = 0.8; // how much of one lane's width the car fills

// ---- Cars: add new files in assets/cars to this list to show them in the menu ----
const CAR_FOLDER = "assets/cars/";
const CARS = [
  { name: "Red", file: "red.svg" },
  { name: "Green", file: "green.svg" },
];

// ---- Music: add new files in assets/music to this list ----
const MUSIC_FOLDER = "assets/music/";
const TRACKS = [
  "Dust & Tape.mp3",
  "Midnight Drift.mp3",
  "Twilight Drive.mp3",
];
const MUSIC_VOLUME = 0.5; // 0 to 1

// ---- Engine sound ----
const ENGINE_FOLDER = "assets/sounds/";
// One per notch on the radio's vent knob, from left to right.
const ENGINE_SOUNDS = ["engine_1.wav", "engine_2.wav", "engine_3.wav", "engine_4.wav"];
const ENGINE_VOLUME = 0.22; // 0 to 1
const ENGINE_RATE_MIN = 0.6; // playback rate as the road starts moving; 1 is the original pitch
const ENGINE_RATE_MAX = 2; // at ROAD_SPEED_MAX
const ENGINE_CURVE = 9; // higher makes the rate climb more at low speed, less at high speed

// ---- Fan sound: plays while the radio's fan knob is turned up ----
const FAN_SOUND = "assets/sounds/fan.wav";
const FAN_VOLUME = 2; // above 1 because the recording is quiet
const FAN_RATE_MIN = 0.5; // playback rate at the low end of the knob; 1 is the original pitch
const FAN_RATE_MAX = 2; // at the high end

// ---- Time of day: scene colors at each hour, blended in between ----
// A vaporwave look at every hour: neon on dark purple at night, pastels by day.
// "sun" is the striped disc, which is up at night too.
const GRID_COLORS = {
  night: {
    skyTop: "#130e36", skyMid: "#24184a", skyLow: "#552a68",
    sunTop: "#ffe04a", sunLow: "#ea3fd2", mountain: "#1a0f66", wire: "#2f8dff",
    ground: "#160f3a", grid: "#dc0ae6", asphalt: "#271d52",
    edge: "#05d9e8", block: "#ff4fc3", line: "#fff07a",
  },
  twilight: {
    skyTop: "#2b1160", skyMid: "#a62c93", skyLow: "#ff9466",
    sunTop: "#fff07a", sunLow: "#ff2e93", mountain: "#3a1478", wire: "#ff7be0",
    ground: "#2f1259", grid: "#ff45cf", asphalt: "#1f1145",
    edge: "#3be8f0", block: "#ff5fb8", line: "#fff07a",
  },
  day: {
    skyTop: "#42b8ea", skyMid: "#a9b4f5", skyLow: "#ffb8e6",
    sunTop: "#fffbd0", sunLow: "#ff78c4", mountain: "#7f73dc", wire: "#d2fbff",
    ground: "#8a6bd6", grid: "#ffb0f2", asphalt: "#4d3f8c",
    edge: "#8ffaff", block: "#ff7cc8", line: "#fff6a8",
  },
};
// Each scenery has these three sets of colors.
const COLOR_HOURS = [
  [0, "night"], [5, "night"], [6, "twilight"], [7.5, "day"],
  [16.5, "day"], [18, "twilight"], [19, "night"], [24, "night"],
];
const START_HOUR = 0; // midnight puts the big sun right over the road

// ---- Scenery: the backgrounds to drive through; the city and beach have their own files ----
const SCENERIES = {
  mountains: { colors: GRID_COLORS, draw: drawGrid },
  city: { colors: CITY_COLORS, draw: drawCity },
  beach: { colors: BEACH_COLORS, draw: drawBeach },
};
let scenery = SCENERIES.mountains; // changed with the radio's A/C, Def and Rec buttons

// ---- Input: maps physical keys to actions ----
const KEYS = {
  KeyA: "left", ArrowLeft: "left",
  KeyD: "right", ArrowRight: "right",
  KeyW: "up", ArrowUp: "up",
  KeyS: "down", ArrowDown: "down",
  Space: "start",
  ShiftLeft: "stop", ShiftRight: "stop",
};
const held = new Set(); // key codes currently down

function isDown(action) {
  return [...held].some((code) => KEYS[code] === action);
}

window.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; // leave browser shortcuts alone
  if (!menu.hidden) return handleMenuKey(e);
  if (e.code === "KeyR") reset();
  if (!KEYS[e.code]) return;
  e.preventDefault(); // stop arrows and space from scrolling
  held.add(e.code);
  if (KEYS[e.code] === "start") {
    road.moving = true;
    loadEngines();
  }
  if (KEYS[e.code] === "stop") road.moving = false;
  else startMusic(); // every other mapped key gets the car moving
});
window.addEventListener("keyup", (e) => held.delete(e.code));
// Keyup never arrives if the window loses focus, so release everything.
window.addEventListener("blur", () => held.clear());

// ---- Car menu ----
const menu = document.getElementById("menu");
const carList = document.getElementById("car-list");
const help = document.getElementById("help");

function buildMenu() {
  for (const choice of CARS) {
    const button = document.createElement("button");
    const picture = document.createElement("img");
    picture.src = CAR_FOLDER + encodeURIComponent(choice.file);
    picture.alt = "";
    button.append(picture, choice.name);
    button.addEventListener("click", () => chooseCar(choice));
    carList.append(button);
  }
  carList.firstElementChild.focus();
}

// Left and right move between cars. The browser already makes Enter and Space
// press the focused button.
function handleMenuKey(e) {
  const step = { left: -1, right: 1 }[KEYS[e.code]];
  if (!step) return;
  e.preventDefault();
  const buttons = [...carList.children];
  const current = buttons.indexOf(document.activeElement);
  const next = current < 0 ? 0 : (current + step + buttons.length) % buttons.length;
  buttons[next].focus();
}

function chooseCar(choice) {
  const normal = document.getElementById("car-normal");
  normal.src = CAR_FOLDER + encodeURIComponent(choice.file);
  normal.alt = `${choice.name} car`;
  // Each light is a named part inside the same file.
  for (const light of ["braking", "left", "right"]) {
    document.getElementById(`car-${light}`).src = `${normal.src}#${light}`;
  }
  menu.hidden = true;
  sprite.hidden = false;
  help.hidden = false;
  radio.hidden = false;
}

// ---- Music playback ----
let music = null; // stays null until the first track plays
let trackIndex = -1; // position in TRACKS

// Browsers only allow sound after a key press or click, so call this from an
// input handler.
function startMusic() {
  if (music || !TRACKS.length) return;
  playTrack(Math.floor(Math.random() * TRACKS.length));
}

function playTrack(index) {
  const track = TRACKS[index];
  trackIndex = index;
  if (!music) {
    music = new Audio();
    music.volume = MUSIC_VOLUME;
    music.loop = true;
    connectRadio(music);
  }
  music.src = MUSIC_FOLDER + encodeURIComponent(track);
  radioTrack.textContent = track.replace(/\.[^.]+$/, ""); // drop the file extension
  radioTime.textContent = "0:00";
  music.play().catch((error) => {
    if (error.name === "AbortError") return; // skipped before it finished loading
    console.warn(`Could not play "${track}":`, error);
    radioTrack.textContent = "Can't play";
    showPlaying(false);
    music = null; // try again on the next key press
  });
}

// step is 1 for the next track or -1 for the previous one; the list wraps around.
function changeTrack(step) {
  if (trackIndex < 0) return startMusic();
  playTrack((trackIndex + step + TRACKS.length) % TRACKS.length);
}

// Before the first track, this starts one.
function togglePlay() {
  if (!music) return startMusic();
  if (music.paused) music.play();
  else music.pause();
}

// ---- Looping sounds ----
let audioContext = null;

// Resolves to a function that takes a playback rate and a volume. The sound is
// silent until that is called. Call this from an input handler, for the same
// reason as startMusic.
async function loadLoop(url) {
  try {
    audioContext ??= new AudioContext();
    const context = audioContext;
    // Web Audio loops with no gap, but can't load files if the page was opened from disk.
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const source = context.createBufferSource();
    source.buffer = await context.decodeAudioData(await response.arrayBuffer());
    source.loop = true;
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(gain).connect(context.destination);
    source.start();
    return (rate, volume) => {
      // Glide to each new value over a few hundredths of a second, to avoid clicks.
      source.playbackRate.setTargetAtTime(rate, context.currentTime, 0.02);
      gain.gain.setTargetAtTime(volume, context.currentTime, 0.02);
    };
  } catch {
    const audio = new Audio(url);
    audio.loop = true;
    audio.preservesPitch = false; // let the pitch rise with the rate
    audio.addEventListener("error", () => console.warn("Could not load", url));
    return (rate, volume) => {
      audio.playbackRate = rate;
      audio.volume = Math.min(1, volume); // the most an audio element allows
      if (volume > 0 && audio.paused) audio.play().catch(() => {});
      if (volume === 0) audio.pause();
    };
  }
}

// ---- Engine playback ----
let engines = null; // one per ENGINE_SOUNDS file once requested; each has a set(rate, volume)
let engineIndex = 0; // position in ENGINE_SOUNDS, chosen with the vent knob

// Call this from an input handler. Every sound loops from the start and only the
// chosen one is audible, so turning the knob is instant.
function loadEngines() {
  if (engines) return;
  engines = ENGINE_SOUNDS.map((file) => {
    const engine = { set() {} }; // silent until loaded
    loadLoop(ENGINE_FOLDER + file).then((set) => (engine.set = set));
    return engine;
  });
}

function engineRate(roadSpeed) {
  // Logarithmic: 0 when stopped, 1 at top speed, climbing fastest at the start.
  const climb = Math.log(1 + (ENGINE_CURVE * roadSpeed) / ROAD_SPEED_MAX) / Math.log(1 + ENGINE_CURVE);
  return ENGINE_RATE_MIN + (ENGINE_RATE_MAX - ENGINE_RATE_MIN) * climb;
}

function updateEngine() {
  if (!engines) return;
  const fade = clamp(road.speed / 0.5, 0, 1); // quick fade as the road starts and stops
  engines.forEach((engine, index) => {
    engine.set(engineRate(road.speed), index === engineIndex ? ENGINE_VOLUME * fade : 0);
  });
}

// ---- Fan playback ----
let fanLevel = 0; // 0 is off, 1 is the fan knob turned all the way up
let fanRequested = false;
let setFanSound = null; // once loaded, a function that takes a playback rate and a volume

function updateFan() {
  if (fanLevel > 0 && !fanRequested) {
    fanRequested = true;
    loadLoop(FAN_SOUND).then((set) => {
      setFanSound = set;
      updateFan(); // catch up with the knob
    });
  }
  if (!setFanSound) return;
  // Equal turns raise the pitch by equal musical steps.
  const rate = FAN_RATE_MIN * (FAN_RATE_MAX / FAN_RATE_MIN) ** fanLevel;
  const fade = clamp(fanLevel / 0.1, 0, 1); // fade in over the first tenth of the turn
  setFanSound(rate, FAN_VOLUME * fade);
}

// ---- Radio display ----
const radio = document.getElementById("radio");
const radioTrack = document.getElementById("radio-track");
const radioTime = document.getElementById("radio-time");
const radioClock = document.getElementById("radio-clock");
const playButton = document.getElementById("radio-play");

function updateClock() {
  radioClock.textContent = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}
updateClock();
setInterval(updateClock, 1000);

// Moves the bars and switches the middle button between play and pause.
function showPlaying(playing) {
  radio.classList.toggle("playing", playing);
  playButton.title = playing ? "Pause" : "Play";
  playButton.setAttribute("aria-label", playButton.title);
}
playButton.addEventListener("click", togglePlay);

document.getElementById("radio-previous").addEventListener("click", () => changeTrack(-1));
document.getElementById("radio-next").addEventListener("click", () => changeTrack(1));

// ---- Vent knob: picks the engine sound ----
const VENT_SWEEP = 135; // degrees from the first notch to the last, centered on straight up
const vent = document.getElementById("vent");
const ventKnob = vent.querySelector(".knob");

function ventAngle(index) {
  return (index / (ENGINE_SOUNDS.length - 1) - 0.5) * VENT_SWEEP;
}

function setVent(index) {
  engineIndex = index;
  ventKnob.style.transform = `rotate(${ventAngle(index)}deg)`;
  vent.querySelectorAll(".notch").forEach((notch, i) => notch.classList.toggle("on", i === index));
  vent.title = `Engine sound ${index + 1} of ${ENGINE_SOUNDS.length}`;
  vent.setAttribute("aria-label", `Vent: ${vent.title}`);
}

ENGINE_SOUNDS.forEach((_, index) => {
  const notch = document.createElement("i");
  notch.className = "notch";
  notch.style.transform = `rotate(${ventAngle(index)}deg)`;
  ventKnob.before(notch);
});
setVent(0);

// A click turns to the next notch, and from the last back to the first.
vent.addEventListener("click", () => setVent((engineIndex + 1) % ENGINE_SOUNDS.length));

// ---- Knobs that turn smoothly ----
// Calls onTurn with the degrees turned, clockwise positive, as the knob is dragged
// around. Arrow keys turn it by keyStep degrees.
function makeTurnable(control, keyStep, onTurn) {
  const knob = control.querySelector(".knob");
  let lastAngle = null; // pointer's last angle around the knob, or null when not dragging

  function pointerAngle(e) {
    const box = knob.getBoundingClientRect();
    const x = e.clientX - (box.left + box.width / 2);
    const y = e.clientY - (box.top + box.height / 2);
    return (Math.atan2(y, x) * 180) / Math.PI;
  }

  control.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    control.setPointerCapture(e.pointerId); // keep turning when the pointer leaves the knob
    lastAngle = pointerAngle(e);
  });
  control.addEventListener("pointermove", (e) => {
    if (lastAngle === null) return;
    const angle = pointerAngle(e);
    const turn = ((angle - lastAngle + 540) % 360) - 180; // the short way around
    lastAngle = angle;
    onTurn(turn);
  });
  control.addEventListener("lostpointercapture", () => (lastAngle = null));

  // With the knob focused (Tab), arrow keys turn it instead of driving.
  control.addEventListener("keydown", (e) => {
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.code];
    if (!step || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    e.stopPropagation();
    onTurn(step * keyStep);
  });
}

// ---- Fan knob: turns on the fan and sets its pitch ----
const FAN_ANGLE_MIN = -150; // 7 o'clock: off
const FAN_ANGLE_MAX = 150; // 5 o'clock: highest pitch
const fan = document.getElementById("fan");
let fanAngle;

function setFanAngle(angle) {
  fanAngle = clamp(angle, FAN_ANGLE_MIN, FAN_ANGLE_MAX);
  fanLevel = (fanAngle - FAN_ANGLE_MIN) / (FAN_ANGLE_MAX - FAN_ANGLE_MIN);
  fan.querySelector(".knob").style.setProperty("--angle", `${fanAngle}deg`);
  fan.classList.toggle("off", fanLevel === 0);
  const text = fanLevel === 0 ? "Off" : `${Math.ceil(fanLevel * 100)}%`;
  fan.title = `Fan: ${text} (drag to turn)`;
  fan.setAttribute("aria-valuenow", Math.ceil(fanLevel * 100));
  fan.setAttribute("aria-valuetext", text);
  updateFan();
}
setFanAngle(FAN_ANGLE_MIN);
makeTurnable(fan, 15, (turn) => setFanAngle(fanAngle + turn));

// ---- Temp knob: sets the time of day ----
// The ring is red from 45 to 225 degrees clockwise from the top. One full turn is
// 24 hours, so that puts 6:00 to 18:00 on red and the night on blue.
const DEGREES_PER_HOUR = 360 / 24;
const SUNRISE_ANGLE = 45;
const temp = document.getElementById("temp");
const tempKnob = temp.querySelector(".knob");
let hour = START_HOUR; // 0 up to 24

function setHour(value) {
  hour = ((value % 24) + 24) % 24; // the knob turns without end
  tempKnob.style.setProperty("--angle", `${SUNRISE_ANGLE + (hour - 6) * DEGREES_PER_HOUR}deg`);
  const minutes = Math.floor(hour * 60);
  const text = new Date(2000, 0, 1, 0, minutes).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  temp.title = `Time of day: ${text} (drag to turn)`;
  temp.setAttribute("aria-valuenow", hour.toFixed(2));
  temp.setAttribute("aria-valuetext", text);
}
setHour(START_HOUR);

makeTurnable(temp, DEGREES_PER_HOUR / 4, (turn) => setHour(hour + turn / DEGREES_PER_HOUR));

// ---- A/C, Def and Rec buttons: pick the scenery ----
// One is always on. Each names its scenery in index.html, in data-scenery.
const sceneryButtons = [...document.querySelectorAll("[data-scenery]")];

function chooseScenery(chosen) {
  scenery = SCENERIES[chosen.dataset.scenery];
  for (const button of sceneryButtons) button.setAttribute("aria-pressed", button === chosen);
}
for (const button of sceneryButtons) button.addEventListener("click", () => chooseScenery(button));

// Don't let a click focus the buttons, so Space keeps controlling the road.
radio.addEventListener("mousedown", (e) => e.preventDefault());

function connectRadio(audio) {
  audio.addEventListener("playing", () => showPlaying(true));
  audio.addEventListener("pause", () => showPlaying(false));
  audio.addEventListener("timeupdate", () => {
    const seconds = Math.floor(audio.currentTime);
    const padded = String(seconds % 60).padStart(2, "0");
    radioTime.textContent = `${Math.floor(seconds / 60)}:${padded}`;
  });
}

// ---- Road state ----
const canvas = document.getElementById("road");
const ctx = canvas.getContext("2d");
const road = { moving: false, speed: 0, distance: 0 }; // distance: stripes driven so far

// ---- Car ----
const sprite = document.getElementById("car");
// x, y is the point between the tires. Negative speeds are left and up.
const car = { x: 0, y: 0, speedX: 0, speedY: 0, tilt: 0 };

function reset() {
  car.x = window.innerWidth / 2;
  car.y = window.innerHeight * START_Y;
  car.speedX = 0;
  car.speedY = 0;
  car.tilt = 0;
  road.moving = false;
  road.speed = 0;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

// Moves value toward target by at most amount.
function approach(value, target, amount) {
  return value + clamp(target - value, -amount, amount);
}

// direction is -1, 0 or 1; with 0 the car slows to a stop.
function nextSpeed(speed, direction, maxSpeed, dt) {
  if (!direction) return approach(speed, 0, FRICTION * dt);
  return clamp(speed + direction * ACCELERATION * dt, -maxSpeed, maxSpeed);
}

// Distance in pixels from the middle of the road to its outer edge, at height y.
function roadHalfWidth(y) {
  const horizon = window.innerHeight * HORIZON;
  const depth = (y - horizon) / (window.innerHeight - horizon); // 0 at horizon, 1 at bottom
  const width = ROAD_WIDTH_TOP + (ROAD_WIDTH_BOTTOM - ROAD_WIDTH_TOP) * depth;
  return (width * window.innerWidth) / 2;
}

// The car is sized to its lane, so it shrinks as it drives up the screen.
function carWidth(y) {
  return roadHalfWidth(y) * LANE_WIDTH * CAR_LANE_SHARE;
}

function update(dt) {
  car.speedX = nextSpeed(car.speedX, isDown("right") - isDown("left"), MAX_SPEED_X, dt);
  car.speedY = nextSpeed(car.speedY, isDown("down") - isDown("up"), MAX_SPEED_Y, dt);

  // Keep the car between its highest and lowest points.
  const y = car.y + car.speedY * dt;
  car.y = clamp(y, window.innerHeight * MIN_Y, window.innerHeight * MAX_Y);
  if (car.y !== y) car.speedY = 0;

  // Keep the car inside the road's edge lines, and on the page. The road narrows
  // toward the horizon, so driving up along an edge also pushes the car inward.
  const x = car.x + car.speedX * dt;
  const center = window.innerWidth / 2;
  const room = Math.min(roadHalfWidth(car.y) * ROAD_EDGE, center) - carWidth(car.y) / 2;
  const maxOffset = Math.max(0, room);
  car.x = clamp(x, center - maxOffset, center + maxOffset);
  // Stop only if the car is heading off the road, so it can always steer back.
  if ((x - car.x) * car.speedX > 0) car.speedX = 0;

  // Ease toward a lean that matches the sideways speed.
  const targetTilt = (car.speedX / MAX_SPEED_X) * MAX_TILT;
  car.tilt += (targetTilt - car.tilt) * Math.min(1, TILT_RATE * dt);

  updateRoad(dt);
}

function updateRoad(dt) {
  // 0 when the car is at its lowest point, 1 at its highest.
  const height = (MAX_Y - car.y / window.innerHeight) / (MAX_Y - MIN_Y);
  const cruise = ROAD_SPEED_MIN + (ROAD_SPEED_MAX - ROAD_SPEED_MIN) * height;
  road.speed = approach(road.speed, road.moving ? cruise : 0, ROAD_ACCELERATION * dt);
  road.distance += road.speed * dt;
  updateEngine();
}

// Blends two "#rrggbb" colors: amount 0 is the first, 1 is the second.
function mixColor(from, to, amount) {
  const channel = (color, i) => parseInt(color.slice(1 + 2 * i, 3 + 2 * i), 16);
  const mixed = [0, 1, 2].map((i) =>
    Math.round(channel(from, i) + (channel(to, i) - channel(from, i)) * amount));
  return `rgb(${mixed.join(" ")})`;
}

function sceneColors() {
  const next = COLOR_HOURS.findIndex(([start]) => start > hour);
  const [startHour, fromName] = COLOR_HOURS[next - 1];
  const [endHour, toName] = COLOR_HOURS[next];
  const { [fromName]: from, [toName]: to } = scenery.colors;
  const amount = (hour - startHour) / (endHour - startHour);
  return Object.fromEntries(
    Object.keys(from).map((name) => [name, mixColor(from[name], to[name], amount)]));
}

// x is a fraction of the screen width and y of the sky height.
const STARS = Array.from({ length: 90 }, () => ({
  x: Math.random(), y: Math.random(), size: 0.6 + Math.random(),
}));

// ---- Wireframe mountains ----
// x and halfWidth are fractions of the screen width, height of the sky height.
// Later ones stand in front.
const MOUNTAINS = [
  { x: 0.6, halfWidth: 0.17, height: 0.3 },
  { x: 0.05, halfWidth: 0.2, height: 0.34 },
  { x: 0.95, halfWidth: 0.22, height: 0.38 },
  { x: 0.38, halfWidth: 0.23, height: 0.4 },
];
const MOUNTAIN_ROWS = 5;

// Splits a mountain into rows of triangles: one point at the peak, then one more
// in each row down to the base. Nudging the points makes it look like rock.
function mountainTriangles({ x, halfWidth, height }, seed) {
  // Repeatable "random" number from -0.5 to 0.5, so the shapes never change.
  const nudge = (n) => {
    const value = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
    return value - Math.floor(value) - 0.5;
  };
  const point = (row, i) => {
    const down = row / MOUNTAIN_ROWS;
    const n = row * 10 + i;
    const across = row ? (2 * i) / row - 1 : 0; // -1 to 1 along the row
    const inside = row > 0 && row < MOUNTAIN_ROWS;
    return {
      x: x + halfWidth * (across * down + (inside ? nudge(n) * 0.18 : 0)),
      y: height * (1 - down + (inside ? nudge(n + 0.5) * 0.14 : 0)),
    };
  };
  const triangles = [];
  for (let row = 0; row < MOUNTAIN_ROWS; row++) {
    for (let i = 0; i <= row; i++) {
      triangles.push([point(row, i), point(row + 1, i), point(row + 1, i + 1)]);
      if (i < row) triangles.push([point(row, i), point(row, i + 1), point(row + 1, i + 1)]);
    }
  }
  return triangles;
}
const MOUNTAIN_SHAPES = MOUNTAINS.map(mountainTriangles);

// color is an "rgb(...)" string from sceneColors.
function withAlpha(color, alpha) {
  return color.replace(")", ` / ${alpha})`);
}

function drawSky(width, horizon, colors) {
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, colors.skyTop);
  sky.addColorStop(0.55, colors.skyMid);
  sky.addColorStop(1, colors.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, horizon);

  // Stars come out over the hour after sunset and fade over the hour before sunrise.
  ctx.globalAlpha = clamp(Math.abs(hour - 12) - 6, 0, 1) * 0.8;
  ctx.fillStyle = "#ffffff";
  for (const star of STARS) {
    ctx.beginPath();
    ctx.arc(star.x * width, star.y * horizon, star.size, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawSun(width, horizon, colors);
}

function drawMountains(width, horizon, colors) {
  ctx.fillStyle = colors.mountain;
  ctx.strokeStyle = colors.wire;
  ctx.lineWidth = 1.5;
  ctx.lineJoin = "round";
  for (const triangles of MOUNTAIN_SHAPES) {
    ctx.beginPath();
    for (const triangle of triangles) {
      for (const [i, corner] of triangle.entries()) {
        const place = [corner.x * width, horizon * (1 - corner.y)];
        if (i) ctx.lineTo(...place);
        else ctx.moveTo(...place);
      }
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
  }
}

// How far across its path the sun is, from 0 to 1, and where that is on the screen.
function sunProgress() {
  return ((hour + 18) % 12) / 12;
}
function sunX(width) {
  return width * (0.08 + 0.84 * sunProgress());
}

// Crosses the sky from left to right twice a day: 6:00 to 18:00, then again
// overnight. It changes over while hidden below the horizon.
function drawSun(width, horizon, colors) {
  const x = sunX(width);
  const y = horizon * (1.35 - 0.91 * Math.sin(Math.PI * sunProgress()));
  const radius = horizon * 0.31;

  const glow = ctx.createRadialGradient(x, y, radius * 0.8, x, y, radius * 2);
  glow.addColorStop(0, withAlpha(colors.sunLow, 0.4));
  glow.addColorStop(1, withAlpha(colors.sunLow, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius * 2, y - radius * 2, radius * 4, radius * 4);

  // The lower half is cut into bands, with gaps that widen toward the bottom.
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - radius, y - radius, radius * 2, radius * 1.05);
  const bands = 7;
  const bandHeight = (radius * 0.95) / bands;
  for (let i = 0; i < bands; i++) {
    const gap = bandHeight * (0.12 + 0.06 * i);
    ctx.rect(x - radius, y + radius * 0.05 + i * bandHeight + gap, radius * 2, bandHeight - gap);
  }
  ctx.clip();
  const face = ctx.createLinearGradient(0, y - radius, 0, y + radius);
  face.addColorStop(0.1, colors.sunTop);
  face.addColorStop(0.9, colors.sunLow);
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fill();
  ctx.restore();
}

// Where a spot on the road is on the screen.
function roadPoint(side, distance) {
  const horizon = window.innerHeight * HORIZON;
  const y = horizon + (window.innerHeight - horizon) / distance;
  return [window.innerWidth / 2 + side * roadHalfWidth(y), y];
}

// Fills a strip of road between two distances. Distance 1 is the bottom of
// the screen, and larger values are closer to the horizon. left and right run
// from -1 (left edge of the road) to 1 (right edge).
function strip(near, far, left, right, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(...roadPoint(left, near));
  ctx.lineTo(...roadPoint(left, far));
  ctx.lineTo(...roadPoint(right, far));
  ctx.lineTo(...roadPoint(right, near));
  ctx.fill();
}
// Edge lines and the lines between lanes
function drawMarkings(colors) {
  // Soft glow on the road beside each edge line, built up from see-through layers.
  for (const spread of [0.02, 0.05, 0.09]) {
    strip(1, Infinity, -ROAD_EDGE, -ROAD_EDGE + spread, withAlpha(colors.edge, 0.12));
    strip(1, Infinity, ROAD_EDGE - spread, ROAD_EDGE, withAlpha(colors.edge, 0.12));
  }
  strip(1, Infinity, -1, -ROAD_EDGE, colors.edge); // edge lines
  strip(1, Infinity, ROAD_EDGE, 1, colors.edge);

  // Stripes: each fills half of its one-unit slot and slides toward the viewer.
  // They fade out with distance, where they would be too thin to draw cleanly.
  for (let i = 0; i < 14; i++) {
    const start = 1 + i - (road.distance % 1);
    const near = Math.max(1, start);
    const far = start + 0.5;
    if (far <= near) continue; // already off the bottom of the screen
    ctx.globalAlpha = clamp((14 - start) / 9, 0, 1);
    for (let lane = 1; lane < LANE_COUNT; lane++) {
      const right = -ROAD_EDGE + lane * (LANE_WIDTH + LANE_LINE);
      strip(near, far, right - LANE_LINE, right, colors.line); // line between lanes
    }
    strip(near, far, -1, -ROAD_EDGE, colors.block); // second color on the edge lines
    strip(near, far, ROAD_EDGE, 1, colors.block);
  }
  ctx.globalAlpha = 1;
}

// Neon haze where the ground meets the sky
function drawHaze(width, height, horizon, color) {
  const hazeHeight = (height - horizon) * 0.16;
  const haze = ctx.createLinearGradient(0, horizon, 0, horizon + hazeHeight);
  haze.addColorStop(0, withAlpha(color, 0.95));
  haze.addColorStop(0.25, withAlpha(color, 0.55));
  haze.addColorStop(1, withAlpha(color, 0));
  ctx.fillStyle = haze;
  ctx.fillRect(0, horizon, width, hazeHeight);
}

function drawScenery() {
  const width = window.innerWidth;
  const height = window.innerHeight;

  // Match the canvas to the window, at full sharpness on high-DPI screens.
  const dpr = window.devicePixelRatio || 1;
  const pixelWidth = Math.round(width * dpr);
  const pixelHeight = Math.round(height * dpr);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const horizon = height * HORIZON;
  const colors = sceneColors();
  scenery.draw(width, height, horizon, colors);
}

function drawGrid(width, height, horizon, colors) {
  drawSky(width, horizon, colors);
  drawMountains(width, horizon, colors);
  ctx.fillStyle = colors.ground; // also covers the sun below the horizon
  ctx.fillRect(0, horizon, width, height - horizon);

  // Neon grid on the ground. The lines running away from the viewer start at the
  // road's edges and use the same scale as strip.
  const gridStep = 0.5;
  for (let side = 1; side * roadHalfWidth(horizon) < width / 2; side += gridStep) {
    strip(1, Infinity, side, side + 0.012, colors.grid);
    strip(1, Infinity, -side - 0.012, -side, colors.grid);
  }
  // The lines across slide toward the viewer with the road, fading out where they
  // would be too close together to draw cleanly.
  ctx.fillStyle = colors.grid;
  for (let distance = 1.5 - (road.distance % 0.5); distance < 16; distance += 0.5) {
    if (distance < 1) continue; // off the bottom of the screen
    ctx.globalAlpha = clamp((16 - distance) / 10, 0, 1);
    const thickness = Math.max(1, 5 / distance);
    ctx.fillRect(0, horizon + (height - horizon) / distance - thickness / 2, width, thickness);
  }
  ctx.globalAlpha = 1;

  strip(1, Infinity, -1, 1, colors.asphalt);
  drawMarkings(colors);
  drawHaze(width, height, horizon, colors.grid);
}

// The brake lights stay on after a tap of Shift until the road has stopped.
function isBraking() {
  const roadStopping = !road.moving && road.speed > 0;
  return isDown("down") || isDown("stop") || roadStopping;
}

// Returns a negative number for left, positive for right, or 0. The keys win, so
// the signal switches sides at once; after release it follows the car's slide.
function turnDirection() {
  return isDown("right") - isDown("left") || car.speedX;
}

function draw() {
  drawScenery();
  sprite.classList.toggle("braking", isBraking());
  sprite.classList.toggle("turning-left", turnDirection() < 0);
  sprite.classList.toggle("turning-right", turnDirection() > 0);
  sprite.style.width = `${carWidth(car.y)}px`;
  sprite.style.transform =
    `translate(${car.x}px, ${car.y}px) translate(-50%, -100%) rotate(${car.tilt}deg)`;
}

// ---- Game loop ----
let last = performance.now();

function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05); // cap jumps after a tab switch
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

buildMenu();
reset();
requestAnimationFrame(frame);
