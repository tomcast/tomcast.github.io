// The mountain scenery: wireframe mountains over a neon grid.
// It uses drawing helpers from shared.js.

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

function drawGridBackdrop(colors) {
  drawSky(colors);
  drawMountains(colors);
  ctx.fillStyle = colors.ground; // also covers the sun below the horizon
  ctx.fillRect(0, view.horizon, view.width, view.ground);

  // Neon grid on the ground. The lines running away from the viewer start at the
  // road's edges and use the same scale as strip.
  const gridStep = 0.5;
  for (let side = 1; side * view.halfRoadTop < view.center; side += gridStep) {
    strip(1, Infinity, side, side + 0.012, colors.grid);
    strip(1, Infinity, -side - 0.012, -side, colors.grid);
  }
}

function drawMountains(colors) {
  const { width, horizon } = view;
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

function drawGridRoad(colors) {
  // The lines across slide toward the viewer with the road, fading out where they
  // would be too close together to draw cleanly.
  ctx.fillStyle = colors.grid;
  for (let distance = 1.5 - (road.distance % 0.5); distance < 16; distance += 0.5) {
    if (distance < 1) continue; // off the bottom of the screen
    ctx.globalAlpha = clamp((16 - distance) / 10, 0, 1);
    const thickness = Math.max(1, 5 / distance);
    ctx.fillRect(0, roadY(distance) - thickness / 2, view.width, thickness);
  }
  ctx.globalAlpha = 1;

  strip(1, Infinity, -1, 1, colors.asphalt);
  drawMarkings(colors);
  drawHaze(colors.grid);
}
