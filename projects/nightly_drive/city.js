// The city scenery: a neon avenue with towers sliding past on both sides.
// It uses drawing helpers from shared.js.
//
// Positions and heights are explained in shared.js.

const CITY_COLORS = {
  night: {
    skyTop: "#090a2c", skyMid: "#3a1273", skyLow: "#d1358f",
    sunTop: "#ffe9a8", sunLow: "#ff4f9a",
    skyline: "#2a1160", skylineLight: "#ff9de0", wall: "#1a1147", front: "#0f0a30",
    windowA: "#ffd76a", windowB: "#ff6fcf", windowC: "#3fe6f5",
    ground: "#0e0a2a", walk: "#33246b", asphalt: "#1d1740", haze: "#d1358f",
    edge: "#05d9e8", block: "#05d9e8", line: "#ffd3f5", palm: "#0c1f3f",
  },
  twilight: {
    skyTop: "#2a1a78", skyMid: "#c2358f", skyLow: "#ffa564",
    sunTop: "#fff3a0", sunLow: "#ff3d7f",
    skyline: "#6a2280", skylineLight: "#ffd08a", wall: "#43206f", front: "#2c1555",
    windowA: "#ffd76a", windowB: "#ff8fd0", windowC: "#6fe6f0",
    ground: "#241046", walk: "#5a3585", asphalt: "#33235c", haze: "#ff8a6a",
    edge: "#3be8f0", block: "#3be8f0", line: "#ffe3f0", palm: "#24124a",
  },
  day: {
    skyTop: "#36c3dc", skyMid: "#8fd6f0", skyLow: "#ffd0e4",
    sunTop: "#fffde0", sunLow: "#ff9ecb",
    skyline: "#b9a2e6", skylineLight: "#f2e6ff", wall: "#a78be0", front: "#8a70cc",
    windowA: "#fff2c0", windowB: "#ffc0e6", windowC: "#a8f4fa",
    ground: "#8b78c8", walk: "#cbb4ee", asphalt: "#5f5496", haze: "#ffd0e4",
    edge: "#a5fbff", block: "#a5fbff", line: "#ffffff", palm: "#2f8f8c",
  },
};

const NEONS = ["#ff4fc3", "#05d9e8", "#ffd84a", "#a46bff"];
// Hotel, neon, karaoke, future, cafe, music, radio, anime
const SIGNS = ["ホテル", "ネオン", "カラオケ", "未来", "カフェ", "音楽", "ラジオ", "アニメ"];
const SIGN_FONT = 'bold 76px "Yu Gothic", Meiryo, "Hiragino Sans", "Noto Sans CJK JP", sans-serif';

const SLOT_LENGTH = 2; // distance from one building to the next
const SLOTS_PER_BLOCK = 6; // the last slot in each block is a cross street
const SLOT_PATTERN = 24; // buildings repeat after this many slots
const SLOTS_SHOWN = 14;
const WALK_EDGE = 1.35; // side where the sidewalk meets the buildings
const FLOOR_HEIGHT = 0.26;
const SIDE_COLUMNS = 5; // windows along the face beside the road
const FRONT_COLUMNS = 6; // windows on the face toward the viewer

function makeBuilding(seed) {
  const random = (n) => seededRandom(seed * 53 + n);
  const floors = 5 + Math.floor(random(1) * 11);
  // Lights about half the windows. Returns three lists, one for each window color.
  const windows = (columns, start) => {
    const lists = [[], [], []];
    for (let i = 0; i < floors * columns; i++) {
      const lit = random(start + i);
      if (lit < 0.5) lists[Math.floor(lit * 6)].push({ floor: Math.floor(i / columns), column: i % columns });
    }
    return lists;
  };
  return {
    floors,
    height: 0.6 + floors * FLOOR_HEIGHT,
    inner: WALK_EDGE + random(2) * 0.12,
    outer: WALK_EDGE + 1.5,
    neon: NEONS[Math.floor(random(3) * NEONS.length)],
    signNeon: NEONS[Math.floor(random(4) * NEONS.length)],
    sign: random(5) < 0.7 ? SIGNS[Math.floor(random(6) * SIGNS.length)] : "",
    sideWindows: windows(SIDE_COLUMNS, 100),
    frontWindows: windows(FRONT_COLUMNS, 300),
  };
}

// One list for each side of the road.
const BUILDINGS = [0, 1].map((side) =>
  Array.from({ length: SLOT_PATTERN }, (_, i) => makeBuilding(1 + i + side * SLOT_PATTERN)));

// Two rows of far-off towers. x and width are fractions of the screen width, and
// height of the sky height. They stay low mid-screen, to leave the sun in view.
const SKYLINE = [0, 1].map((row) =>
  Array.from({ length: 44 }, (_, i) => {
    const random = (n) => seededRandom(900 + row * 500 + i * 7 + n);
    const x = i / 44;
    const fromMiddle = Math.min(1, Math.abs(x - 0.5) * 5);
    const tall = row ? 0.12 : 0.2;
    return {
      x,
      width: 0.018 + random(1) * 0.012,
      height: tall + random(2) * (0.1 + 0.22 * fromMiddle),
      mast: random(3) < 0.25,
      lights: Array.from({ length: 7 }, (_, n) => ({ x: random(n + 10), y: random(n + 20) })),
    };
  }));

function drawCityBackdrop(colors) {
  drawSky(colors);
  drawSkyline(colors);
  ctx.fillStyle = colors.ground; // also covers the sun below the horizon
  ctx.fillRect(0, view.horizon, view.width, view.ground);
  for (const side of [-1, 1]) {
    strip(1, Infinity, side, side * (WALK_EDGE + 0.15), colors.walk);
  }
}

function drawCityRoad(colors) {
  drawAvenue(colors);
  drawHaze(colors.haze);

  // Far to near, so closer things cover the ones behind.
  const firstSlot = Math.floor(road.distance / SLOT_LENGTH);
  for (let slot = firstSlot + SLOTS_SHOWN; slot >= firstSlot; slot--) {
    const distance = 1 + slot * SLOT_LENGTH - road.distance;
    // New slots fade in at the far end.
    ctx.globalAlpha = clamp((1 + SLOTS_SHOWN * SLOT_LENGTH - distance) / 5, 0, 1);
    for (const side of [-1, 1]) {
      if (slot % SLOTS_PER_BLOCK !== SLOTS_PER_BLOCK - 1) {
        const building = BUILDINGS[side < 0 ? 0 : 1][slot % SLOT_PATTERN];
        drawBuilding(building, side, distance + 0.05, distance + SLOT_LENGTH - 0.05, colors);
      }
      if (distance < 1) continue; // already off the screen
      if (slot % 2) drawStreetLight(side, distance);
      else drawPalm(side * 1.18, distance, colors.palm, colors.windowB);
    }
  }
  ctx.globalAlpha = 1;
}

function drawSkyline(colors) {
  const { width, horizon } = view;
  SKYLINE.forEach((towers, row) => {
    ctx.fillStyle = row ? colors.skyline : withAlpha(colors.skyline, 0.55); // farther is fainter
    for (const tower of towers) {
      const top = horizon * (1 - tower.height);
      ctx.fillRect(tower.x * width, top, tower.width * width, horizon - top);
      if (tower.mast) {
        const middle = (tower.x + tower.width / 2) * width;
        ctx.fillRect(middle - 1, top - horizon * 0.08, 2, horizon * 0.08);
      }
    }
    if (!row) return;
    ctx.fillStyle = withAlpha(colors.skylineLight, 0.7);
    for (const tower of towers) {
      for (const light of tower.lights) {
        const x = (tower.x + tower.width * (0.12 + 0.7 * light.x)) * width;
        ctx.fillRect(x, horizon * (1 - tower.height * (0.1 + 0.8 * light.y)), 2, 2);
      }
    }
  });
}

function drawAvenue(colors) {
  // Joints between the paving slabs
  for (let distance = 1.5 - (road.distance % 0.5); distance < 10; distance += 0.5) {
    if (distance < 1) continue;
    ctx.globalAlpha = clamp((10 - distance) / 8, 0, 1);
    for (const side of [-1, 1]) {
      strip(distance, distance + 0.03, side, side * (WALK_EDGE + 0.15), colors.ground);
    }
  }
  ctx.globalAlpha = 1;

  strip(1, Infinity, -1, 1, colors.asphalt);

  const firstSlot = Math.floor(road.distance / SLOT_LENGTH);
  // Calls draw with each slot in view and where it starts and ends.
  const eachSlot = (draw) => {
    for (let slot = firstSlot; slot < firstSlot + SLOTS_SHOWN; slot++) {
      const start = 1 + slot * SLOT_LENGTH - road.distance;
      draw(slot, start, start + SLOT_LENGTH);
    }
  };
  const isCrossStreet = (slot) => slot % SLOTS_PER_BLOCK === SLOTS_PER_BLOCK - 1;

  // Each building's neon shines on the wet road: bands that add light,
  // brightest at the edge.
  ctx.globalCompositeOperation = "lighter";
  eachSlot((slot, start, end) => {
    if (isCrossStreet(slot)) return;
    for (const side of [-1, 1]) {
      const { neon } = BUILDINGS[side < 0 ? 0 : 1][slot % SLOT_PATTERN];
      for (let band = 0; band < 10; band++) {
        ctx.globalAlpha = 0.03 * (10 - band);
        strip(Math.max(1, start), end, side * (1 - band * 0.06), side * (1 - (band + 1) * 0.06), neon);
      }
    }
  });
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";

  drawMarkings(colors);

  // Cross streets cover the sidewalk and markings, with a crosswalk on each side.
  eachSlot((slot, start, end) => {
    if (!isCrossStreet(slot)) return;
    strip(Math.max(1, start), end, -12, 12, colors.asphalt);
    ctx.globalAlpha = clamp((22 - start) / 12, 0, 1) * 0.85;
    for (const near of [start + 0.1, end - 0.5]) {
      const far = near + 0.4;
      if (far <= 1) continue;
      ctx.fillStyle = colors.line;
      ctx.beginPath();
      for (let bar = 0; bar < 11; bar++) {
        const left = -0.93 + bar * 0.172;
        addStrip(Math.max(1, near), far, left, left + 0.1);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
}

function drawBuilding(building, side, start, end, colors) {
  const near = Math.max(1, start);
  if (end <= near) return;
  const inner = side * building.inner;
  // Skip it once even its far end, and a sign sticking out, are off the screen.
  const reach = building.inner * roadHalfWidth(end) - 0.34 * unitSize(near) - 20;
  if (reach > view.center) return;

  const { height, neon } = building;
  const outer = side * building.outer;
  const length = end - start;
  const fade = ctx.globalAlpha;
  const hazeAmount = clamp((near - 3) / 22, 0, 0.85);
  const face = { building, fade, hazeAmount, hasWindows: near < 20, colors };

  // The front faces the viewer, so it is all at one distance.
  if (start >= 1) {
    drawFace(face, colors.front, FRONT_COLUMNS, building.frontWindows, 0,
      (across) => inner + (outer - inner) * across, () => near);
  }
  drawFace(face, colors.wall, SIDE_COLUMNS, building.sideWindows, (near - start) / length,
    () => inner, (across) => Math.max(1, start + length * across));

  // Neon tube up the corner and along the roof
  ctx.strokeStyle = neon;
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (start >= 1) {
    ctx.moveTo(...raisedPoint(outer, near, height));
    ctx.lineTo(...raisedPoint(inner, near, height));
    ctx.moveTo(...raisedPoint(inner, near, 0.4));
    ctx.lineTo(...raisedPoint(inner, near, height));
  } else {
    ctx.moveTo(...raisedPoint(inner, near, height));
  }
  ctx.lineTo(...raisedPoint(inner, end, height));
  strokeGlow(Math.max(1, 5 / near), fade * (1 - hazeAmount));

  const signDistance = start + length * 0.45;
  if (building.sign && signDistance > 1 && signDistance < 18) {
    drawSign(building, side, inner, signDistance, fade * (1 - hazeAmount));
  }
  ctx.globalAlpha = fade;
}

// Draws one wall. sideAt and distanceAt give the position of a spot on it, from 0 to 1
// along the wall. Anything before first is already off the screen.
function drawFace(face, color, columns, windows, first, sideAt, distanceAt) {
  const { building, fade, hazeAmount, hasWindows, colors } = face;
  // An upright line on the wall: where it meets the ground, and its scale.
  const upright = (across) => {
    const distance = distanceAt(across);
    return { x: roadX(sideAt(across), distance), y: roadY(distance), unit: unitSize(distance) };
  };
  const panel = (left, right, bottom, top) => {
    ctx.moveTo(left.x, left.y - bottom * left.unit);
    ctx.lineTo(left.x, left.y - top * left.unit);
    ctx.lineTo(right.x, right.y - top * right.unit);
    ctx.lineTo(right.x, right.y - bottom * right.unit);
    ctx.closePath();
  };
  const fillPanel = (left, right, bottom, top) => {
    ctx.beginPath();
    panel(left, right, bottom, top);
    ctx.fill();
  };
  const start = upright(0);
  const end = upright(1);

  ctx.fillStyle = color;
  fillPanel(start, end, 0, building.height);

  // Shop windows along the street
  ctx.fillStyle = building.neon;
  ctx.globalAlpha = fade * 0.75;
  fillPanel(upright(0.06), upright(0.94), 0.06, 0.32);
  ctx.globalAlpha = fade;

  if (hasWindows) {
    const lefts = [];
    const rights = [];
    for (let column = 0; column < columns; column++) {
      lefts.push(upright((column + 0.25) / columns));
      rights.push(upright((column + 0.8) / columns));
    }
    const windowColors = [colors.windowA, colors.windowB, colors.windowC];
    for (let i = 0; i < windows.length; i++) {
      ctx.fillStyle = windowColors[i];
      ctx.beginPath();
      for (const { floor, column } of windows[i]) {
        if ((column + 0.8) / columns <= first) continue;
        const left = lefts[column];
        const right = rights[column];
        const bottom = 0.5 + floor * FLOOR_HEIGHT;
        if (left.y < bottom * left.unit && right.y < bottom * right.unit) continue; // above the screen
        panel(left, right, bottom, bottom + 0.14);
      }
      ctx.fill();
    }
  }

  // Distance haze over the whole wall
  if (hazeAmount > 0) {
    ctx.fillStyle = colors.haze;
    ctx.globalAlpha = fade * hazeAmount;
    fillPanel(start, end, 0, building.height);
    ctx.globalAlpha = fade;
  }
}

// Strokes the current path as a bright line inside a soft, wide one.
function strokeGlow(lineWidth, alpha) {
  ctx.globalAlpha = alpha * 0.25;
  ctx.lineWidth = lineWidth * 4;
  ctx.stroke();
  ctx.globalAlpha = alpha;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

// A sign that sticks out over the sidewalk, reading downward.
function drawSign({ sign, signNeon }, side, inner, distance, alpha) {
  const unit = unitSize(distance);
  const size = 0.34 * unit; // of one character's square
  const [wallX, top] = raisedPoint(inner, distance, 1.15 + 0.34 * sign.length);
  const left = side < 0 ? wallX : wallX - size;

  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#0c0726";
  ctx.strokeStyle = signNeon;
  ctx.beginPath();
  ctx.rect(left, top, size, size * sign.length);
  ctx.fill();
  strokeGlow(Math.max(1, 4 / distance), alpha);

  // Scaling one font size is much faster than setting a new size for every sign.
  ctx.save();
  ctx.translate(left + size / 2, top);
  ctx.scale(size / 100, size / 100);
  ctx.fillStyle = signNeon;
  ctx.font = SIGN_FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < sign.length; i++) ctx.fillText(sign[i], 0, 100 * (i + 0.54));
  ctx.restore();
}

function drawStreetLight(side, distance) {
  const fade = ctx.globalAlpha;
  const unit = unitSize(distance);
  const [x, y] = roadPoint(side * 1.06, distance);
  const top = y - 1.55 * unit;
  const lampX = x - side * 0.32 * unit; // the arm reaches over the road

  ctx.strokeStyle = "#5b4a9c";
  ctx.lineWidth = Math.max(1, 0.03 * unit);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, top + 0.12 * unit);
  ctx.quadraticCurveTo(x, top, lampX, top);
  ctx.stroke();

  ctx.fillStyle = "#ffc4f0";
  for (const [radius, alpha] of [[0.2, 0.1], [0.12, 0.2], [0.05, 1]]) {
    ctx.globalAlpha = fade * alpha;
    ctx.beginPath();
    ctx.arc(lampX, top + 0.02 * unit, radius * unit, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.globalAlpha = fade;
}
