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
// Dragging the car, with a finger or the mouse
const DRAG_PULL = 8; // how hard the car chases the finger; higher is snappier
const DRAG_ACCELERATION = 6000;
const DRAG_SIGNAL_SPEED = 50; // slower than this, a shaky finger would flicker the lights
const TAP_TIME = 250; // milliseconds; a longer touch is a drag
const TAP_MOVE = 10; // farthest a tap can move
const DOUBLE_TAP_TIME = 350; // milliseconds between two taps

// ---- Cars: add new files in assets/cars to this list to show them in the menu ----
const CAR_FOLDER = "assets/cars/";
const CARS = [
  { name: "Blue", file: "blue.svg" },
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
const FAN_SOUND = "assets/sounds/fan.flac";
const FAN_VOLUME = 2; // above 1 because the recording is quiet
const FAN_RATE_MIN = 0.5; // playback rate at the low end of the knob; 1 is the original pitch
const FAN_RATE_MAX = 2; // at the high end

// ---- Time of day ----
const START_HOUR = 0; // midnight puts the big sun right over the road

// ---- Scenery: the backgrounds to drive through, each in its own file ----
// animated means it keeps moving while the car is stopped.
const SCENERIES = {
  mountains: { colors: GRID_COLORS, drawBackdrop: drawGridBackdrop, drawRoad: drawGridRoad },
  city: { colors: CITY_COLORS, drawBackdrop: drawCityBackdrop, drawRoad: drawCityRoad },
  beach: { colors: BEACH_COLORS, drawBackdrop: drawBeachBackdrop, drawRoad: drawBeachRoad, animated: true },
};
let scenery = SCENERIES.mountains; // changed with the radio's A/C, Def and Rec buttons

// ---- Lives: shown on the gear selector ----
const LIVES = 6;
const CRASH_GRACE = 1.5; // seconds after a crash when another one costs nothing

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
  for (const code of held) {
    if (KEYS[code] === action) return true;
  }
  return false;
}

window.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; // leave browser shortcuts alone
  if (!menu.hidden) return handleMenuKey(e);
  if (e.code === "KeyR") reset();
  if (isGameOver) return; // leaves Enter and Space to the button
  if (!KEYS[e.code]) return;
  e.preventDefault(); // stop arrows and space from scrolling
  held.add(e.code);
  if (KEYS[e.code] === "start") startRoad();
  if (KEYS[e.code] === "stop") road.moving = false;
  else startMusic(); // every other mapped key gets the car moving
});
window.addEventListener("keyup", (e) => held.delete(e.code));
// Keyup never arrives if the window loses focus, so release everything.
window.addEventListener("blur", () => held.clear());

function startRoad() {
  road.moving = true;
  startEngine();
}

// ---- Dragging: steers the car, and speeds it up or slows it down ----
// A drag can start anywhere on the road, so a finger doesn't have to cover the car.
let drag = null; // while dragging: the pointer's id and position, and where it started
let lastTap = -Infinity; // when the last single tap ended

canvas.addEventListener("pointerdown", (e) => {
  if (drag || isGameOver || e.button !== 0) return;
  canvas.setPointerCapture(e.pointerId); // keep steering when the pointer crosses the dash or radio
  drag = {
    id: e.pointerId, time: e.timeStamp,
    startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY,
    carX: car.x, carY: car.y,
  };
  startRoad();
  startMusic();
});

canvas.addEventListener("pointermove", (e) => {
  if (e.pointerId !== drag?.id) return;
  drag.x = e.clientX;
  drag.y = e.clientY;
});

canvas.addEventListener("pointerup", (e) => {
  // Phones may only allow sound once the finger lifts.
  audioContext?.resume();
  startMusic();
  if (e.pointerId !== drag?.id) return;

  const moved = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
  const isTap = e.timeStamp - drag.time < TAP_TIME && moved < TAP_MOVE;
  const isDoubleTap = isTap && e.timeStamp - lastTap < DOUBLE_TAP_TIME;
  if (isDoubleTap) road.moving = false;
  lastTap = isTap && !isDoubleTap ? e.timeStamp : -Infinity;
});

canvas.addEventListener("lostpointercapture", (e) => {
  if (e.pointerId === drag?.id) drag = null;
});
// A long press would open a menu and cancel the drag.
canvas.addEventListener("contextmenu", (e) => e.preventDefault());

// Browsers don't click for a second finger, so press the button here. That lets the
// radio work while another finger steers.
let hasSecondFinger = false;
document.addEventListener("touchstart", (e) => (hasSecondFinger = e.touches.length > 1), { passive: true });
document.addEventListener("touchend", (e) => {
  if (!hasSecondFinger) return;
  for (const touch of e.changedTouches) {
    const button = touch.target.closest("button");
    if (!button?.contains(document.elementFromPoint(touch.clientX, touch.clientY))) continue;
    e.preventDefault(); // in case this browser does click
    button.click();
  }
});

// The speed that takes the car from one place to another, slowing as it arrives.
function dragSpeed(speed, from, to, maxSpeed, dt) {
  const wanted = Math.abs(to - from) < 1 ? 0 : clamp((to - from) * DRAG_PULL, -maxSpeed, maxSpeed);
  return approach(speed, wanted, DRAG_ACCELERATION * dt);
}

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
  audioContext ??= new AudioContext(); // phones only allow sound if this happens during a tap
  sprite.hidden = false;
  help.hidden = false;
  radio.hidden = false;
  dash.hidden = false;
  levers.hidden = false;
}

// ---- Lives and game over ----
const gameOver = document.getElementById("game-over");
const gameOverDistance = document.getElementById("game-over-distance");
const gameOverBest = document.getElementById("game-over-best");
const driveAgain = document.getElementById("drive-again");
let lives = LIVES;
let isGameOver = false;
let crashGrace = 0; // seconds left

// traffic.js calls this when the player's car hits another one.
function crash() {
  if (isGameOver || crashGrace > 0) return;
  lives--;
  crashGrace = CRASH_GRACE;
  showGear(lives);
  if (lives > 0) return;
  isGameOver = true;
  road.moving = false;
  held.clear();
  drag = null;
}

function updateLives(dt) {
  crashGrace = Math.max(0, crashGrace - dt);
  // Let the car roll to a stop first, so the distance is final.
  if (isGameOver && gameOver.hidden && road.speed === 0) showGameOver();
}

function showGameOver() {
  const distance = document.createElement("b");
  distance.textContent = `${milesDriven().toFixed(2)} miles`;
  gameOverDistance.replaceChildren("You made it ", distance);
  gameOverBest.textContent = isRecord()
    ? "New best distance!"
    : `Your best: ${bestDistance.toFixed(2)} miles`;
  saveBest();
  gameOver.hidden = false;
  driveAgain.focus();
}
driveAgain.addEventListener("click", () => reset());

// ---- Emergency brake: turns on chill mode ----
// In chill mode there is no traffic, and the best distance stops counting. Turning it
// off starts the distance over, with all the lives back.
const levers = document.getElementById("levers");
const brake = document.getElementById("brake");
const chillSign = document.getElementById("chill-sign");
let isChill = false;

function setChill(on) {
  if (on === isChill) return;
  isChill = on;
  brake.setAttribute("aria-pressed", on);
  chillSign.hidden = !on;
  if (on) {
    clearTraffic();
  } else {
    startTrip();
    lives = LIVES;
    showGear(lives);
  }
}
brake.addEventListener("click", () => {
  if (!isGameOver) setChill(!isChill);
});
// Don't let a click focus the lever, so Space keeps controlling the road.
levers.addEventListener("mousedown", (e) => e.preventDefault());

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
    if (error.name === "NotAllowedError") {
      music = null; // needs a tap first; the next one tries again
      radioTrack.textContent = "Ready";
      return;
    }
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
    let lastRate = 1;
    let lastVolume = 0;
    return (rate, volume) => {
      if (volume === lastVolume && (rate === lastRate || volume === 0)) return; // no change to hear
      lastRate = rate;
      lastVolume = volume;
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
const engines = []; // one function per loaded ENGINE_SOUNDS file, from loadLoop
const enginesRequested = new Set(); // positions in ENGINE_SOUNDS
let engineStarted = false;
let engineIndex = 0; // position in ENGINE_SOUNDS, chosen with the vent knob
let engineHeard = 0; // the one playing: stays on the last choice until the new one loads

// Call this from an input handler, for the same reason as startMusic.
function startEngine() {
  engineStarted = true;
  loadChosenEngine();
}

// Each sound loads the first time it is chosen.
function loadChosenEngine() {
  const index = engineIndex;
  if (!engineStarted || enginesRequested.has(index)) return;
  enginesRequested.add(index);
  loadLoop(ENGINE_FOLDER + ENGINE_SOUNDS[index]).then((set) => (engines[index] = set));
}

// How high the engine is revving: 0 when stopped, 1 at top speed. Logarithmic, so it
// climbs fastest at the start.
function enginePitch() {
  return Math.log(1 + (ENGINE_CURVE * road.speed) / ROAD_SPEED_MAX) / Math.log(1 + ENGINE_CURVE);
}

function updateEngine() {
  if (!engineStarted) return;
  if (engines[engineIndex]) engineHeard = engineIndex;
  const rate = ENGINE_RATE_MIN + (ENGINE_RATE_MAX - ENGINE_RATE_MIN) * enginePitch();
  const volume = ENGINE_VOLUME * clamp(road.speed / 0.5, 0, 1); // quick fade as the road starts and stops
  engines.forEach((set, index) => set(rate, index === engineHeard ? volume : 0));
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

const clockFormat = new Intl.DateTimeFormat([], { hour: "numeric", minute: "2-digit" });

function updateClock() {
  radioClock.textContent = clockFormat.format(new Date());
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
  loadChosenEngine();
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
  let box; // where the knob is, measured as each drag starts

  function pointerAngle(e) {
    const x = e.clientX - (box.left + box.width / 2);
    const y = e.clientY - (box.top + box.height / 2);
    return (Math.atan2(y, x) * 180) / Math.PI;
  }

  control.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    control.setPointerCapture(e.pointerId); // keep turning when the pointer leaves the knob
    box = knob.getBoundingClientRect();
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
  const minutes = Math.round(hour * 60);
  const text = clockFormat.format(new Date(2000, 0, 1, 0, minutes));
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

// ---- Car ----
const sprite = document.getElementById("car");
// x, y is the point between the tires. Negative speeds are left and up.
const car = { x: 0, y: 0, speedX: 0, speedY: 0, tilt: 0 };

// Starts a new drive.
function reset() {
  car.x = view.center;
  car.y = view.height * START_Y;
  car.speedX = 0;
  car.speedY = 0;
  car.tilt = 0;
  road.moving = false;
  road.speed = 0;
  setChill(false);
  road.distance = 0;
  startTrip();
  clearTraffic();
  drag = null;
  lives = LIVES;
  crashGrace = 0;
  isGameOver = false;
  gameOver.hidden = true;
  showGear(lives);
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

// The distance up the road that is drawn at height y.
function distanceAt(y) {
  return view.ground / (y - view.horizon);
}

// The car is sized to its lane, so it shrinks as it drives up the screen.
function carWidth(y) {
  return roadHalfWidth(distanceAt(y)) * LANE_WIDTH * CAR_LANE_SHARE;
}

function update(dt) {
  if (drag) {
    // The car moves as far as the finger has.
    car.speedX = dragSpeed(car.speedX, car.x, drag.carX + drag.x - drag.startX, MAX_SPEED_X, dt);
    car.speedY = dragSpeed(car.speedY, car.y, drag.carY + drag.y - drag.startY, MAX_SPEED_Y, dt);
  } else {
    car.speedX = nextSpeed(car.speedX, isDown("right") - isDown("left"), MAX_SPEED_X, dt);
    car.speedY = nextSpeed(car.speedY, isDown("down") - isDown("up"), MAX_SPEED_Y, dt);
  }

  // Keep the car between its highest and lowest points.
  const y = car.y + car.speedY * dt;
  car.y = clamp(y, view.height * MIN_Y, view.height * MAX_Y);
  if (car.y !== y) car.speedY = 0;

  // Keep the car inside the road's edge lines, and on the page. The road narrows
  // toward the horizon, so driving up along an edge also pushes the car inward.
  const x = car.x + car.speedX * dt;
  const center = view.center;
  const room = Math.min(roadHalfWidth(distanceAt(car.y)) * ROAD_EDGE, center) - carWidth(car.y) / 2;
  const maxOffset = Math.max(0, room);
  car.x = clamp(x, center - maxOffset, center + maxOffset);
  // Stop only if the car is heading off the road, so it can always steer back.
  if ((x - car.x) * car.speedX > 0) car.speedX = 0;

  // Ease toward a lean that matches the sideways speed.
  const targetTilt = (car.speedX / MAX_SPEED_X) * MAX_TILT;
  car.tilt += (targetTilt - car.tilt) * Math.min(1, TILT_RATE * dt);

  updateRoad(dt);
  updateTraffic(dt);
  updateLives(dt);
  updateEngine();
}

function updateRoad(dt) {
  // 0 when the car is at its lowest point, 1 at its highest.
  const height = (MAX_Y - car.y / view.height) / (MAX_Y - MIN_Y);
  const cruise = ROAD_SPEED_MIN + (ROAD_SPEED_MAX - ROAD_SPEED_MIN) * height;
  road.speed = approach(road.speed, road.moving ? cruise : 0, ROAD_ACCELERATION * dt);
  road.distance += road.speed * dt;
}

// The brake lights stay on after a tap of Shift until the road has stopped.
function isBraking() {
  const roadStopping = !road.moving && road.speed > 0;
  const draggedBack = drag && car.speedY > DRAG_SIGNAL_SPEED;
  return isDown("down") || isDown("stop") || roadStopping || Boolean(draggedBack);
}

// Returns a negative number for left, positive for right, or 0. The keys win, so
// the signal switches sides at once; after release it follows the car's slide.
function turnDirection() {
  if (drag && Math.abs(car.speedX) < DRAG_SIGNAL_SPEED) return 0;
  return isDown("right") - isDown("left") || car.speedX;
}

function draw() {
  drawScenery();
  drawTraffic();
  const turn = turnDirection();
  sprite.classList.toggle("hit", crashGrace > 0);
  sprite.classList.toggle("braking", isBraking());
  sprite.classList.toggle("turning-left", turn < 0);
  sprite.classList.toggle("turning-right", turn > 0);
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
  updateDash(dt, engineStarted ? enginePitch() : null);
  requestAnimationFrame(frame);
}

buildMenu();
buildGears(LIVES);
reset();
requestAnimationFrame(frame);
