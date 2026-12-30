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
const HORIZON = 0.3; // fraction of the screen height; keep it above MIN_Y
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
  if (KEYS[e.code] === "start") road.moving = true;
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
const road = { moving: false, speed: 0, offset: 0 }; // offset: 0 to 1, within one stripe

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
  road.offset = (road.offset + road.speed * dt) % 1;
}

function drawRoad() {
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
  ctx.fillStyle = "#18251f"; // ground
  ctx.fillRect(0, horizon, width, height - horizon);

  // Fills a strip of road between two distances. Distance 1 is the bottom of
  // the screen, and larger values are closer to the horizon. left and right run
  // from -1 (left edge of the road) to 1 (right edge).
  function strip(near, far, left, right, color) {
    const point = (side, distance) => {
      const y = horizon + (height - horizon) / distance;
      return [width / 2 + side * roadHalfWidth(y), y];
    };
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(...point(left, near));
    ctx.lineTo(...point(left, far));
    ctx.lineTo(...point(right, far));
    ctx.lineTo(...point(right, near));
    ctx.fill();
  }

  strip(1, Infinity, -1, 1, "#343849"); // asphalt
  strip(1, Infinity, -1, -ROAD_EDGE, "#8f96b3"); // edge lines
  strip(1, Infinity, ROAD_EDGE, 1, "#8f96b3");

  // Stripes: each fills half of its one-unit slot and slides toward the viewer.
  // They fade out with distance, where they would be too thin to draw cleanly.
  for (let i = 0; i < 14; i++) {
    const start = 1 + i - road.offset;
    const near = Math.max(1, start);
    const far = start + 0.5;
    if (far <= near) continue; // already off the bottom of the screen
    ctx.globalAlpha = clamp((14 - start) / 9, 0, 1);
    for (let lane = 1; lane < LANE_COUNT; lane++) {
      const right = -ROAD_EDGE + lane * (LANE_WIDTH + LANE_LINE);
      strip(near, far, right - LANE_LINE, right, "#f0dfa0"); // line between lanes
    }
    strip(near, far, -1, -ROAD_EDGE, "#b8323a"); // red blocks on the edges
    strip(near, far, ROAD_EDGE, 1, "#b8323a");
  }
  ctx.globalAlpha = 1;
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
  drawRoad();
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
