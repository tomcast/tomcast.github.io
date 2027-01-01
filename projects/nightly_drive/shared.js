// What the three sceneries (grid.js, city.js and beach.js) share: the canvas, the
// shape of the road, and things they all draw. Load this before them.
//
// Positions: "side" runs across the road (-1 and 1 are its outer edges), and
// "distance" runs away from the viewer (1 is the bottom of the screen), both as in
// strip. Heights are in units where 1 reaches the horizon, so taller things stand
// out against the sky.

// ---- Shape of the road ----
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

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

// ---- Canvas and window size ----
const canvas = document.getElementById("road");
const ctx = canvas.getContext("2d", { alpha: false });
const road = { moving: false, speed: 0, distance: 0 }; // distance: stripes driven so far

// Sizes in pixels, worked out once per window size because drawing uses them
// thousands of times per frame.
const view = {};

function resizeView() {
  view.width = window.innerWidth;
  view.height = window.innerHeight;
  view.pixelRatio = window.devicePixelRatio || 1;
  view.center = view.width / 2;
  view.horizon = view.height * HORIZON;
  view.ground = view.height - view.horizon; // height of the ground
  view.halfRoadTop = (ROAD_WIDTH_TOP * view.width) / 2;
  view.halfRoadGrowth = ((ROAD_WIDTH_BOTTOM - ROAD_WIDTH_TOP) * view.width) / 2;
  // Match the canvas to the window, at full sharpness on high-DPI screens.
  canvas.width = backdrop.width = Math.round(view.width * view.pixelRatio);
  canvas.height = backdrop.height = Math.round(view.height * view.pixelRatio);
  painted.scenery = null; // resizing clears both canvases
}

// ---- Drawing a frame ----
// Each scenery has drawBackdrop, for everything that stays still, and drawRoad, for
// what moves. The backdrop is kept and copied in, and only painted again when the
// scenery, the time of day or the window size changes.
const backdrop = document.createElement("canvas");
const backdropCtx = backdrop.getContext("2d", { alpha: false });
const painted = { scenery: null, hour: 0, distance: 0, colors: null }; // what is on the canvas

function drawScenery() {
  if (window.devicePixelRatio !== view.pixelRatio) resizeView(); // moved to another screen
  const isNew = painted.scenery !== scenery || painted.hour !== hour;
  if (!isNew && !scenery.animated && painted.distance === road.distance) return; // no change

  if (isNew) {
    painted.scenery = scenery;
    painted.hour = hour;
    painted.colors = sceneColors();
    ctx.setTransform(view.pixelRatio, 0, 0, view.pixelRatio, 0, 0);
    scenery.drawBackdrop(painted.colors);
    backdropCtx.drawImage(canvas, 0, 0);
  } else {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(backdrop, 0, 0);
    ctx.setTransform(view.pixelRatio, 0, 0, view.pixelRatio, 0, 0);
  }
  painted.distance = road.distance;
  scenery.drawRoad(painted.colors);
}

window.addEventListener("resize", resizeView);
// The browser can drop a canvas's contents, such as when the graphics driver restarts.
for (const surface of [canvas, backdrop]) {
  surface.addEventListener("contextrestored", () => (painted.scenery = null));
}
resizeView();

// ---- Colors ----
// Each scenery has these three sets of colors.
const COLOR_HOURS = [
  [0, "night"], [5, "night"], [6, "twilight"], [7.5, "day"],
  [16.5, "day"], [18, "twilight"], [19, "night"], [24, "night"],
];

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

// color is an "rgb(...)" string from sceneColors.
function withAlpha(color, alpha) {
  return color.replace(")", ` / ${alpha})`);
}

// ---- Positions on the screen ----
// Pixels from the middle of the road to its outer edge. The road narrows evenly from
// the bottom of the screen up to the horizon.
function roadHalfWidth(distance) {
  return view.halfRoadTop + view.halfRoadGrowth / distance;
}

function roadX(side, distance) {
  return view.center + side * roadHalfWidth(distance);
}

function roadY(distance) {
  return view.horizon + view.ground / distance;
}

// Pixels in one unit of height at this distance.
function unitSize(distance) {
  return view.ground / distance;
}

// The next two make a new array each time, so code that runs for many points per
// frame uses the functions above instead.
function roadPoint(side, distance) {
  return [roadX(side, distance), roadY(distance)];
}

// A point above the road, height units up.
function raisedPoint(side, distance, up) {
  return [roadX(side, distance), roadY(distance) - up * unitSize(distance)];
}

// ---- Shapes ----
// Repeatable "random" number from 0 to 1, so the scenery never changes shape.
function seededRandom(n) {
  const value = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function addShape(...points) {
  points.forEach((point, i) => (i ? ctx.lineTo(...point) : ctx.moveTo(...point)));
  ctx.closePath();
}

// Adds a strip of road between two distances to the current path. left and right run
// from -1 (left edge of the road) to 1 (right edge).
function addStrip(near, far, left, right) {
  const nearHalf = roadHalfWidth(near);
  const farHalf = roadHalfWidth(far);
  const nearY = roadY(near);
  const farY = roadY(far);
  ctx.moveTo(view.center + left * nearHalf, nearY);
  ctx.lineTo(view.center + left * farHalf, farY);
  ctx.lineTo(view.center + right * farHalf, farY);
  ctx.lineTo(view.center + right * nearHalf, nearY);
  ctx.closePath();
}

function strip(near, far, left, right, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  addStrip(near, far, left, right);
  ctx.fill();
}

// ---- Sky ----
// x is a fraction of the screen width and y of the sky height.
const STARS = Array.from({ length: 90 }, () => ({
  x: Math.random(), y: Math.random(), size: 0.6 + Math.random(),
}));

function drawSky(colors) {
  const { width, horizon } = view;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, colors.skyTop);
  sky.addColorStop(0.55, colors.skyMid);
  sky.addColorStop(1, colors.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, horizon + 1); // the ground covers the extra pixel

  // Stars come out over the hour after sunset and fade over the hour before sunrise.
  ctx.globalAlpha = clamp(Math.abs(hour - 12) - 6, 0, 1) * 0.8;
  ctx.fillStyle = "#ffffff";
  for (const star of STARS) {
    ctx.beginPath();
    ctx.arc(star.x * width, star.y * horizon, star.size, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawSun(colors);
}

// How far across its path the sun is, from 0 to 1, and where that is on the screen.
function sunProgress() {
  return ((hour + 18) % 12) / 12;
}
function sunX() {
  return view.width * (0.08 + 0.84 * sunProgress());
}

// Crosses the sky from left to right twice a day: 6:00 to 18:00, then again
// overnight. It changes over while hidden below the horizon.
function drawSun(colors) {
  const { horizon } = view;
  const x = sunX();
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

// ---- Road ----
// Edge lines and the lines between lanes
function drawMarkings(colors) {
  // Soft glow on the road beside each edge line, built up from see-through layers.
  ctx.globalAlpha = 0.12;
  for (const spread of [0.02, 0.05, 0.09]) {
    strip(1, Infinity, -ROAD_EDGE, -ROAD_EDGE + spread, colors.edge);
    strip(1, Infinity, ROAD_EDGE - spread, ROAD_EDGE, colors.edge);
  }
  ctx.globalAlpha = 1;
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
function drawHaze(color) {
  const { width, horizon } = view;
  const hazeHeight = view.ground * 0.16;
  const haze = ctx.createLinearGradient(0, horizon, 0, horizon + hazeHeight);
  haze.addColorStop(0, withAlpha(color, 0.95));
  haze.addColorStop(0.25, withAlpha(color, 0.55));
  haze.addColorStop(1, withAlpha(color, 0));
  ctx.fillStyle = haze;
  ctx.fillRect(0, horizon, width, hazeHeight);
}

// position is a side value, as described above. The palm leans toward the road.
function drawPalm(position, distance, color, rimColor) {
  const side = Math.sign(position);
  const unit = unitSize(distance);
  const [x, y] = roadPoint(position, distance);
  const topX = x - side * 0.12 * unit;
  const topY = y - 1.5 * unit;

  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(1, 0.055 * unit);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + side * 0.05 * unit, y - 0.8 * unit, topX, topY);
  ctx.stroke();
  ctx.lineCap = "butt";

  // Each leaf is two curves from the top of the trunk to its drooping tip, with a
  // thin neon rim so it stands out from the buildings.
  ctx.fillStyle = color;
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = Math.max(0.5, 0.008 * unit);
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (const [reach, drop] of [[-0.5, 0.2], [-0.46, -0.08], [-0.24, -0.3], [0.24, -0.3], [0.46, -0.08], [0.5, 0.2]]) {
    const tipX = topX + reach * unit;
    const tipY = topY + drop * unit;
    const bendX = topX + reach * 0.55 * unit;
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(bendX, topY + (drop - 0.3) * unit, tipX, tipY);
    ctx.quadraticCurveTo(bendX, topY + (drop - 0.13) * unit, topX, topY);
  }
  ctx.fill();
  ctx.stroke();
}
