// The beach scenery: a coast road with the sea on the left, and palms, marble
// columns and a few plain white houses on the sand.
// It uses drawing helpers from shared.js. Positions and heights are
// explained in shared.js.

const BEACH_COLORS = {
  night: {
    skyTop: "#0c1040", skyMid: "#43308f", skyLow: "#e0689f",
    sunTop: "#fff0b0", sunLow: "#ff5fa2", cloud: "#b45ab8", island: "#3a2a78",
    seaFar: "#a65aa8", sea: "#123a78", glint: "#ffb3dc", foam: "#c9d8ff",
    sand: "#7d5f9e", wetSand: "#58478a", tileA: "#d9c2f0", tileB: "#5b3f92",
    asphalt: "#2a2058", edge: "#ff7cc8", block: "#ff7cc8", line: "#d8fbff", haze: "#e0689f",
    marble: "#eee4ff", marbleShade: "#8d7cc4", house: "#e6defa", houseShade: "#a99cd6",
    houseWindow: "#4a3a86", palm: "#0f3350", palmRim: "#ff86cf",
  },
  twilight: {
    skyTop: "#3a2a90", skyMid: "#e0609f", skyLow: "#ffc07a",
    sunTop: "#fff6b0", sunLow: "#ff4f80", cloud: "#ff9db0", island: "#7a3a90",
    seaFar: "#ffb088", sea: "#3a4aa0", glint: "#ffe0a0", foam: "#ffe6ea",
    sand: "#c98aa8", wetSand: "#8f62a0", tileA: "#ffdcd8", tileB: "#a0559a",
    asphalt: "#463070", edge: "#ff8fc0", block: "#ff8fc0", line: "#fff3e0", haze: "#ffb088",
    marble: "#fff0ea", marbleShade: "#c088b8", house: "#fff2ee", houseShade: "#d3a3c6",
    houseWindow: "#7a4a90", palm: "#2a3560", palmRim: "#ffa6b8",
  },
  day: {
    skyTop: "#3fc2e6", skyMid: "#a4e2f4", skyLow: "#ffe0ea",
    sunTop: "#fffde0", sunLow: "#ffa3c8", cloud: "#ffffff", island: "#8fa8dc",
    seaFar: "#b4f0ee", sea: "#2bbfc8", glint: "#ffffff", foam: "#ffffff",
    sand: "#ffdccb", wetSand: "#e6b8b8", tileA: "#ffffff", tileB: "#ffa8cf",
    asphalt: "#7f76b0", edge: "#ff9ccc", block: "#ff9ccc", line: "#ffffff", haze: "#ffe0ea",
    marble: "#ffffff", marbleShade: "#c3b9e2", house: "#ffffff", houseShade: "#d6d0ec",
    houseWindow: "#8c9fd0", palm: "#1f9a88", palmRim: "#c8fff0",
  },
};

const PROMENADE_EDGE = 1.16; // side where the tiled path meets the sand
const SHORE_LEFT = -1.62; // average side of the waterline
const SHORE_RIGHT = 2.9;

// What stands beside the road, one entry every SPOT_LENGTH, repeating.
const SPOT_LENGTH = 2;
const SPOTS_SHOWN = 14;
const RIGHT_SPOTS = [
  "palm", "column", "house", "palm", "ruin", "palms", "column", "palm",
  "palm", "palms", "column", "palm", "tall house", "column", "palms", "ruin",
];
const LEFT_SPOTS = [
  "palm", "", "column", "palm", "", "column", "palm", "ruin",
  "gate", "palm", "column", "", "palm", "ruin", "", "column",
];

// x, y and width are fractions of the screen width, sky height and screen width.
const CLOUDS = [
  { x: 0.1, y: 0.42, width: 0.17 }, { x: 0.31, y: 0.2, width: 0.12 },
  { x: 0.27, y: 0.66, width: 0.13 }, { x: 0.68, y: 0.54, width: 0.14 },
  { x: 0.9, y: 0.76, width: 0.18 },
];
// Low islands on the horizon. height is a fraction of the sky height, and each
// house is a fraction of the way along.
const ISLANDS = [
  { x: 0.03, width: 0.24, height: 0.15, houses: [0.42, 0.5, 0.64] },
  { x: 0.72, width: 0.34, height: 0.12, houses: [0.3, 0.45] },
];

function drawBeachBackdrop(colors) {
  drawSky(colors);
  drawClouds(colors);
  drawIslands(colors);

  const water = ctx.createLinearGradient(0, view.horizon, 0, view.height);
  water.addColorStop(0, colors.seaFar);
  water.addColorStop(0.35, colors.sea);
  water.addColorStop(1, colors.sea);
  ctx.fillStyle = water;
  ctx.fillRect(0, view.horizon, view.width, view.ground); // also covers the sun below the horizon
}

function drawBeachRoad(colors) {
  const time = performance.now() / 1000;
  drawWaves(time, colors);
  drawSand(time, colors);
  drawPromenade(colors);
  strip(1, Infinity, -1, 1, colors.asphalt);
  drawMarkings(colors);
  ctx.globalAlpha = 0.6;
  drawHaze(colors.haze);

  // Far to near, so closer things cover the ones behind.
  const firstSpot = Math.floor(road.distance / SPOT_LENGTH);
  for (let spot = firstSpot + SPOTS_SHOWN; spot >= firstSpot; spot--) {
    const distance = 1 + spot * SPOT_LENGTH - road.distance;
    ctx.globalAlpha = clamp((1 + SPOTS_SHOWN * SPOT_LENGTH - distance) / 10, 0, 1);
    drawSpot(RIGHT_SPOTS[spot % RIGHT_SPOTS.length], 1, distance, colors);
    drawSpot(LEFT_SPOTS[spot % LEFT_SPOTS.length], -1, distance, colors);
  }
  ctx.globalAlpha = 1;
}

// Flat-bottomed clouds, each built from a bar and two bumps
function drawClouds(colors) {
  const { width, horizon } = view;
  ctx.fillStyle = colors.cloud;
  ctx.globalAlpha = 0.55;
  for (const cloud of CLOUDS) {
    const x = cloud.x * width;
    const y = cloud.y * horizon;
    const length = cloud.width * width;
    const size = horizon * 0.05;
    ctx.beginPath();
    ctx.roundRect(x - length / 2, y - size, length, size, size / 2);
    ctx.roundRect(x - length * 0.3, y - size * 1.9, length * 0.42, size * 1.9, size * 0.9);
    ctx.roundRect(x - length * 0.05, y - size * 1.5, length * 0.38, size * 1.5, size * 0.7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawIslands(colors) {
  const { width, horizon } = view;
  for (const island of ISLANDS) {
    const left = island.x * width;
    const length = island.width * width;
    const rise = island.height * horizon;
    const hill = (t) => Math.sin(Math.PI * t) * (0.75 + 0.25 * Math.sin(t * 9)); // 0 to 1
    ctx.fillStyle = colors.island;
    ctx.beginPath();
    ctx.moveTo(left, horizon + 1);
    for (let i = 0; i <= 24; i++) ctx.lineTo(left + (length * i) / 24, horizon - rise * hill(i / 24));
    ctx.lineTo(left + length, horizon + 1);
    ctx.fill();

    const size = horizon * 0.035;
    for (const t of island.houses) {
      const x = left + length * t;
      const y = horizon - rise * hill(t) * 0.7;
      ctx.fillStyle = colors.house;
      ctx.fillRect(x, y - size, size * 1.3, size);
      ctx.fillStyle = colors.houseShade;
      ctx.fillRect(x - size * 0.4, y - size, size * 0.4, size);
    }
  }
}

function drawWaves(time, colors) {
  const { height, horizon } = view;
  drawDashes(SHORE_LEFT - 0.2, -7, 9, colors.glint, 0.45);
  drawDashes(SHORE_RIGHT + 0.2, 6, 5, colors.glint, 0.45);

  // The sun's reflection: short bars that shimmer, spreading out toward the viewer
  const middle = sunX();
  ctx.fillStyle = colors.sunLow;
  for (let row = 0; row < 16; row++) {
    const down = (row + 0.5) / 16;
    const reach = horizon * (0.3 - 0.12 * down) * (0.75 + 0.25 * Math.sin(time * 1.7 + row * 2.4));
    ctx.globalAlpha = 0.7 * (1 - down);
    ctx.fillRect(middle - reach, horizon + down * height * 0.17, reach * 2, 1.5 + 3 * down);
  }
  ctx.globalAlpha = 1;
}

// Scatters short lines on the ground between two sides. They slide toward the
// viewer with the road, and fade with distance.
function drawDashes(from, to, perRow, color, alpha) {
  ctx.fillStyle = color;
  const spacing = 0.4;
  for (let row = Math.ceil(road.distance / spacing); ; row++) {
    const distance = 1 + row * spacing - road.distance;
    if (distance >= 14.5) break; // faded out
    ctx.globalAlpha = alpha * clamp((14.5 - distance) / 8, 0, 1);
    const y = roadY(distance);
    const unit = unitSize(distance);
    const thickness = Math.max(1, 4 / distance);
    for (let i = 0; i < perRow; i++) {
      const random = seededRandom((row % 500) * 17 + i * 3.7 + from);
      const x = roadX(from + ((i + random) / perRow) * (to - from), distance);
      const length = (0.12 + 0.3 * random) * unit;
      if (x < view.width && x + length > 0) ctx.fillRect(x, y, length, thickness);
    }
  }
  ctx.globalAlpha = 1;
}

// The waterline is drawn through this many points, evenly spaced up the screen.
const SHORE_STEPS = 70;
const SHORE_DISTANCES = Array.from({ length: SHORE_STEPS }, (_, i) => 1 / (1 - i / SHORE_STEPS));

// The side of the waterline at each of those points: it winds along the coast, and
// washes in and out over time.
function shoreLine(shore, time) {
  return SHORE_DISTANCES.map((distance) => {
    const along = distance + road.distance;
    const wash = 0.03 * Math.sin(time / 0.9 + along * 0.4);
    const bend = 0.08 * Math.sin(along * 0.7) + 0.03 * Math.sin(along * 1.9);
    // Straighter far away, where the bends would be too close together to draw cleanly
    return shore + (bend + wash) * Math.min(1, (4 / distance) ** 2);
  });
}

// Adds a line to the path that runs beside the waterline, offset by a side amount.
function addShoreLine(line, offset, backward) {
  for (let step = 0; step < SHORE_STEPS; step++) {
    const i = backward ? SHORE_STEPS - 1 - step : step;
    ctx.lineTo(roadX(line[i] + offset, SHORE_DISTANCES[i]), roadY(SHORE_DISTANCES[i]));
  }
}

function fillShoreBand(line, from, to, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  addShoreLine(line, from, false);
  addShoreLine(line, to, true);
  ctx.fill();
}

function drawSand(time, colors) {
  for (const shore of [SHORE_LEFT, SHORE_RIGHT]) {
    const out = Math.sign(shore); // toward the water
    const line = shoreLine(shore, time);

    // Sand from the road's edge to the water
    ctx.fillStyle = colors.sand;
    ctx.beginPath();
    addShoreLine(line, 0, false);
    ctx.lineTo(...roadPoint(out, SHORE_DISTANCES[SHORE_STEPS - 1]));
    ctx.lineTo(...roadPoint(out, 1));
    ctx.fill();

    fillShoreBand(line, -0.13 * out, 0, colors.wetSand);
    fillShoreBand(line, -0.01 * out, 0.05 * out, colors.foam);
    ctx.globalAlpha = 0.6;
    fillShoreBand(line, 0.13 * out, 0.155 * out, colors.foam); // the next wave
    ctx.globalAlpha = 1;
  }
  drawDashes(-PROMENADE_EDGE, SHORE_LEFT + 0.22, 2, colors.wetSand, 0.5);
  drawDashes(PROMENADE_EDGE, SHORE_RIGHT - 0.3, 6, colors.wetSand, 0.5);
}

// A checkered path along both sides of the road
function drawPromenade(colors) {
  const tile = 0.25;
  const middle = (1 + PROMENADE_EDGE) / 2;
  // An even mix of the two colors, for where the checks are too small to see
  for (const side of [-1, 1]) {
    strip(1, Infinity, side, side * PROMENADE_EDGE, colors.tileA);
    ctx.globalAlpha = 0.5;
    strip(1, Infinity, side, side * PROMENADE_EDGE, colors.tileB);
    ctx.globalAlpha = 1;
  }
  for (let row = Math.floor(road.distance / tile); ; row++) {
    const start = 1 + row * tile - road.distance;
    if (start >= 11) break; // faded out
    const near = Math.max(1, start);
    const far = start + tile;
    if (far <= near) continue;
    ctx.globalAlpha = clamp((11 - start) / 6, 0, 1); // too small to draw cleanly far away
    for (const side of [-1, 1]) {
      strip(near, far, side, side * middle, row % 2 ? colors.tileA : colors.tileB);
      strip(near, far, side * middle, side * PROMENADE_EDGE, row % 2 ? colors.tileB : colors.tileA);
    }
  }
  ctx.globalAlpha = 1;
}

function drawSpot(kind, side, distance, colors) {
  if (kind.endsWith("house")) {
    drawHouse(side * 1.7, distance, kind === "tall house", colors);
    return;
  }
  if (!kind || distance < 1) return; // nothing here, or already off the screen
  const place = side * 1.33;
  if (kind === "palm") drawPalm(place, distance, colors.palm, colors.palmRim);
  if (kind === "palms") {
    drawPalm(side * 2.1, distance + 0.6, colors.palm, colors.palmRim);
    drawPalm(place, distance, colors.palm, colors.palmRim);
  }
  if (kind === "column") drawColumn(...roadPoint(place, distance), unitSize(distance), 1.7, false, colors);
  if (kind === "ruin") drawColumn(...roadPoint(place, distance), unitSize(distance), 0.75, true, colors);
  if (kind === "gate") drawGate(side, distance, colors);
}

// x, y is the middle of the base. height is in units, and unit is pixels per unit.
function drawColumn(x, y, unit, height, broken, colors) {
  const half = 0.09 * unit; // half the shaft's width
  const base = y - 0.1 * unit;
  const top = y - height * unit;
  const shaftTop = broken ? top : top + 0.13 * unit;

  const marble = ctx.createLinearGradient(x - half * 1.5, 0, x + half * 1.5, 0);
  marble.addColorStop(0, colors.marbleShade);
  marble.addColorStop(0.35, colors.marble);
  marble.addColorStop(0.6, colors.marble);
  marble.addColorStop(1, colors.marbleShade);
  ctx.fillStyle = marble;

  ctx.beginPath();
  if (broken) {
    addShape([x - half, base], [x - half, top + 0.12 * unit], [x - half * 0.3, top],
      [x + half * 0.2, top + 0.1 * unit], [x + half, top + 0.05 * unit], [x + half, base]);
  } else {
    addShape([x - half, base], [x - half * 0.86, shaftTop], [x + half * 0.86, shaftTop], [x + half, base]);
  }
  ctx.fill();
  ctx.fillRect(x - half * 1.3, base, half * 2.6, 0.05 * unit);
  ctx.fillRect(x - half * 1.6, base + 0.05 * unit, half * 3.2, 0.05 * unit);

  // Grooves down the shaft
  ctx.strokeStyle = colors.marbleShade;
  ctx.lineWidth = Math.max(0.5, 0.012 * unit);
  ctx.beginPath();
  for (const across of [-0.55, -0.18, 0.18, 0.55]) {
    ctx.moveTo(x + across * half, base);
    ctx.lineTo(x + across * half * 0.9, shaftTop + (broken ? 0.13 * unit : 0));
  }
  ctx.stroke();
  if (broken) return;

  // Scrolls under a flat slab
  ctx.fillRect(x - half * 1.7, top, half * 3.4, 0.05 * unit);
  ctx.fillRect(x - half * 1.3, top + 0.05 * unit, half * 2.6, 0.08 * unit);
  for (const across of [-1.3, 1.3]) {
    ctx.beginPath();
    ctx.arc(x + across * half, top + 0.1 * unit, 0.055 * unit, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
  }
}

// Two columns holding up a small temple roof
function drawGate(side, distance, colors) {
  const unit = unitSize(distance);
  const [x, y] = roadPoint(side * 1.4, distance);
  const left = side < 0 ? x - 0.9 * unit : x;
  const right = left + 0.9 * unit;
  const top = y - 1.7 * unit;
  drawColumn(left, y, unit, 1.7, false, colors);
  drawColumn(right, y, unit, 1.7, false, colors);

  const over = 0.2 * unit; // how far the roof sticks out
  ctx.fillStyle = colors.marble;
  ctx.fillRect(left - over, top - 0.12 * unit, right - left + 2 * over, 0.12 * unit);
  ctx.beginPath();
  addShape([left - over, top - 0.14 * unit], [(left + right) / 2, top - 0.45 * unit], [right + over, top - 0.14 * unit]);
  ctx.fill();
  ctx.fillStyle = colors.marbleShade;
  ctx.beginPath();
  addShape([left, top - 0.17 * unit], [(left + right) / 2, top - 0.37 * unit], [right, top - 0.17 * unit]);
  ctx.fill();
}

// A plain white block with a few small windows. inner is the side of the wall that
// faces the road.
function drawHouse(inner, start, tall, colors) {
  const out = Math.sign(inner);
  const end = start + 1.5;
  const near = Math.max(1, start);
  if (end <= near) return;
  const height = tall ? 1.9 : 1.15;
  const wall = (distance, up) => raisedPoint(inner, clamp(distance, near, end), up);

  // Fills a rectangle on the wall beside the road.
  const wallPanel = (from, to, bottom, top, color) => {
    if (to <= near) return; // already off the screen
    ctx.fillStyle = color;
    ctx.beginPath();
    addShape(wall(from, bottom), wall(from, top), wall(to, top), wall(to, bottom));
    ctx.fill();
  };
  wallPanel(start, end, 0, height, colors.houseShade);
  wallPanel(start + 0.3, start + 0.55, 0.55, 0.8, colors.houseWindow);
  wallPanel(start + 0.95, start + 1.2, 0.55, 0.8, colors.houseWindow);
  if (tall) wallPanel(start + 0.3, start + 0.55, 1.3, 1.55, colors.houseWindow);
  if (start < 1) return; // the front is off the screen

  // The front faces the viewer, so it is drawn flat.
  const unit = unitSize(start);
  const [x, y] = roadPoint(inner, start);
  const frontPanel = (from, to, bottom, top, color) => {
    ctx.fillStyle = color;
    const left = out > 0 ? x + from * unit : x - to * unit;
    ctx.fillRect(left, y - top * unit, (to - from) * unit, (top - bottom) * unit);
  };
  frontPanel(0, 1.3, 0, height, colors.house);
  frontPanel(0.2, 0.45, 0, 0.55, colors.houseWindow); // door
  frontPanel(0.8, 1.02, 0.5, 0.75, colors.houseWindow);
  if (tall) frontPanel(0.3, 0.52, 1.25, 1.5, colors.houseWindow);
}
