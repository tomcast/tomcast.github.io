// Drawing helpers shared by city.js and beach.js. Load this before them.
//
// Positions: "side" runs across the road (-1 and 1 are its outer edges), and
// "distance" runs away from the viewer (1 is the bottom of the screen), both as in
// strip. Heights are in units where 1 reaches the horizon, so taller things stand
// out against the sky.

// Repeatable "random" number from 0 to 1, so the scenery never changes shape.
function seededRandom(n) {
  const value = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

// A point above the road, height units up.
function raisedPoint(side, distance, up) {
  const [x, y] = roadPoint(side, distance);
  return [x, y - up * unitSize(distance)];
}

// Pixels in one unit of height at this distance.
function unitSize(distance) {
  return (window.innerHeight * (1 - HORIZON)) / distance;
}

function addShape(...points) {
  points.forEach((point, i) => (i ? ctx.lineTo(...point) : ctx.moveTo(...point)));
  ctx.closePath();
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
