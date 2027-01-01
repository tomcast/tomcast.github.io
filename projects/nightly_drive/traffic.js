// Other cars on the road, going the same way as the player but slower.
// Loaded after shared.js. The player's car, in game.js, is "car" and "sprite".
//
// Distances and speeds use the same scale as the road: stripes, and stripes per
// second. A car's "ahead" is how far along the road it is, like road.distance.

// Add new files in assets/traffic to this list. Repeat one to see it more often.
const TRAFFIC_FOLDER = "assets/traffic/";
const TRAFFIC_FILES = [
  "blue.svg", "purple.svg", "white.svg", "taxi.svg", "van.svg",
  "suv.svg", "suv.svg", "school-bus.svg",
  "seventies-coupe.svg", "nineties-coupe.svg", "big-wing-coupe.svg", "hot-hatch.svg",
];
const TRAFFIC_TALLEST = 1.32; // height of the tallest one, the bus, as a share of its width

const TRAFFIC_SPEED_MIN = 0.7; // 14 mph on the dash
const TRAFFIC_SPEED_MAX = 4; // 80 mph
const TRAFFIC_SPEED_SHARE = 0.8; // new cars go at most this share of the player's speed
const TRAFFIC_GAP_MIN = 0.7; // seconds between new cars
const TRAFFIC_GAP_MAX = 2.2;
const TRAFFIC_LIMIT = 8; // most cars at once
const TRAFFIC_START = 26; // distance where cars appear
const TRAFFIC_END = 30; // and where ones that pull away are removed
const TRAFFIC_BRAKING = 5; // how quickly cars slow down and speed up

const CAR_LENGTH = 0.6; // distance a car takes up on the road
const CAR_SIDE = LANE_WIDTH * CAR_LANE_SHARE; // width of a car, on the same scale as side
const TOUCH_SIDE = CAR_SIDE * 0.92; // cars this close side by side are touching

const SAME_CRASH = 1; // seconds apart two touches must be to count as separate crashes

const cars = document.getElementById("cars");
let traffic = []; // each has element, lane side, ahead, speed, cruise, wasBeside and touchedAt
let untilNextCar = 0; // seconds
let trafficTime = 0; // seconds

function laneSide(lane) {
  return -ROAD_EDGE + LANE_WIDTH / 2 + lane * (LANE_WIDTH + LANE_LINE);
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function addTrafficCar() {
  const ahead = road.distance + TRAFFIC_START - 1;
  // Only lanes with room for another car, and never the last open one, so there is
  // always a way through.
  const isBusy = (lane, room) =>
    traffic.some((other) => other.side === laneSide(lane) && Math.abs(other.ahead - ahead) < room);
  const lanes = Array.from({ length: LANE_COUNT }, (_, lane) => lane);
  const open = lanes.filter((lane) => !isBusy(lane, 4));
  if (open.length < 2) return;

  const element = document.createElement("img");
  element.className = "traffic";
  element.alt = "";
  element.src = TRAFFIC_FOLDER + TRAFFIC_FILES[Math.floor(Math.random() * TRAFFIC_FILES.length)];
  // Full size for the bottom of the screen, then only ever scaled down.
  const width = roadHalfWidth(1) * CAR_SIDE;
  element.style.width = `${width}px`;
  element.style.opacity = 0;
  cars.append(element);

  const fastest = Math.min(TRAFFIC_SPEED_MAX, road.speed * TRAFFIC_SPEED_SHARE);
  const speed = randomBetween(TRAFFIC_SPEED_MIN, fastest);
  const side = laneSide(open[Math.floor(Math.random() * open.length)]);
  traffic.push({ element, width, side, ahead, speed, cruise: speed, wasBeside: false, touchedAt: -Infinity });
}

function clearTraffic() {
  for (const other of traffic) other.element.remove();
  traffic = [];
}

// How fast a car can go and still stop behind what is in front of it in its lane.
// player has side, ahead and speed.
function safeSpeed(self, player) {
  let limit = Infinity;
  for (const other of [player, ...traffic]) {
    if (other === self || other.ahead <= self.ahead) continue;
    if (Math.abs(other.side - self.side) >= TOUCH_SIDE) continue;
    const gap = Math.max(0, other.ahead - self.ahead - CAR_LENGTH - 0.25);
    limit = Math.min(limit, other.speed + Math.sqrt(2 * TRAFFIC_BRAKING * gap));
  }
  return limit;
}

// Call this after the player's car and the road have moved.
function updateTraffic(dt) {
  trafficTime += dt;
  untilNextCar -= dt;
  const canPass = !isChill && road.moving && road.speed * TRAFFIC_SPEED_SHARE > TRAFFIC_SPEED_MIN;
  if (untilNextCar <= 0 && canPass && traffic.length < TRAFFIC_LIMIT) {
    addTrafficCar();
    untilNextCar = randomBetween(TRAFFIC_GAP_MIN, TRAFFIC_GAP_MAX);
  }

  const playerDistance = distanceAt(car.y);
  const player = {
    side: (car.x - view.center) / roadHalfWidth(playerDistance),
    ahead: road.distance + playerDistance - 1,
    speed: road.speed,
  };
  for (const other of traffic) {
    const target = Math.min(other.cruise, safeSpeed(other, player));
    other.speed = approach(other.speed, target, TRAFFIC_BRAKING * dt);
    other.ahead += other.speed * dt;
  }
  for (const other of traffic) bump(other, player);

  traffic = traffic.filter((other) => {
    const distance = 1 + other.ahead - road.distance;
    // Gone once its roof is below the screen.
    const roof = roadY(distance) - roadHalfWidth(distance) * CAR_SIDE * TRAFFIC_TALLEST;
    const isVisible = distance < TRAFFIC_END && roof < view.height;
    if (!isVisible) other.element.remove();
    return isVisible;
  });
}

// Moves a car to touch the player's bumper, along with any it is then touching in its
// lane. direction is 1 when pushed forward and -1 when pushed back.
function push(other, ahead, direction) {
  other.ahead = ahead;
  for (const next of traffic) {
    if (next === other || next.side !== other.side) continue;
    const gap = (next.ahead - other.ahead) * direction;
    if (gap >= 0 && gap < CAR_LENGTH) push(next, ahead + CAR_LENGTH * direction, direction);
  }
}

// Keeps the player's car from driving through another one.
function bump(other, player) {
  const gap = other.ahead - player.ahead;
  const across = player.side - other.side;
  const isBeside = Math.abs(gap) < CAR_LENGTH;
  const isInLine = Math.abs(across) < TOUCH_SIDE;

  if (isBeside && isInLine) {
    // Staying in touch with a car is one crash. Being caught up from behind is not the
    // player's fault, so it only counts while dropping back.
    const isNew = trafficTime - other.touchedAt > SAME_CRASH;
    const isPlayersFault = other.wasBeside || gap > 0 || car.speedY > 0;
    other.touchedAt = trafficTime;
    if (isNew && isPlayersFault) crash();

    if (other.wasBeside) {
      // Steered into its side: slide along it, with a small bounce.
      const away = Math.sign(across) || 1;
      player.side = other.side + away * TOUCH_SIDE;
      car.x = view.center + player.side * roadHalfWidth(distanceAt(car.y));
      if (car.speedX * away < 0) car.speedX *= -0.3;
    } else if (gap > 0) {
      // Ran into its back: stuck at its speed until the player steers around it.
      push(other, player.ahead + CAR_LENGTH, 1);
      road.speed = Math.min(road.speed, other.speed);
      car.speedY = Math.max(0, car.speedY);
    } else {
      // Dropped back into the one behind
      push(other, player.ahead - CAR_LENGTH, -1);
      other.speed = Math.min(other.speed, road.speed);
      car.speedY = Math.min(0, car.speedY);
    }
  }
  other.wasBeside = isBeside && (!isInLine || other.wasBeside);
}

function drawTraffic() {
  for (const other of traffic) {
    const distance = 1 + other.ahead - road.distance;
    const scale = (roadHalfWidth(distance) * CAR_SIDE) / other.width;
    other.element.style.transform =
      `translate(${roadX(other.side, distance)}px, ${roadY(distance)}px) translate(-50%, -100%) scale(${scale})`;
    other.element.style.opacity = clamp((TRAFFIC_START - distance) / 8, 0, 1); // fades in
    // Nearer cars cover the ones behind them, including the player's.
    other.element.style.zIndex = distance < distanceAt(car.y) ? 200 - Math.round(distance * 6) : -Math.round(distance * 6);
  }
}
