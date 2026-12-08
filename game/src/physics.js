// Golden Hour Soccer — the ball and the bodies: movement, friction,
// collisions, walls, goal mouths and the out-of-bounds rules.

import { BALL, PITCH, PLAYER } from './config.js';

export function clamp(value, min, max) {
  return value < min ? min : value > max ? value : value;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

export function makeBall() {
  return {
    x: PITCH.x + PITCH.width / 2,
    y: PITCH.y + PITCH.height / 2,
    z: 0, // height above the grass; a hard shot leaves the ground
    vx: 0,
    vy: 0,
    vz: 0,
    lastTouch: null, // the player object that last played it
    lastTouchTeam: -1,
    speed: 0,
  };
}

export function makePlayer(teamIndex, spot, team) {
  const dir = team.attacksRight ? 1 : -1;
  const x = PITCH.x + (team.attacksRight ? spot.x : 1 - spot.x) * PITCH.width;
  const y = PITCH.y + spot.y * PITCH.height;
  return {
    team: teamIndex,
    role: spot.role,
    number: spot.number,
    x,
    y,
    vx: 0,
    vy: 0,
    facing: dir, // radians; the way the player is looking
    homeX: x,
    homeY: y,
    stamina: PLAYER.staminaMax,
    sprinting: false,
    tackleAt: -10,
    passAt: -10,
    hasBall: false,
    controlled: false,
    dive: 0, // goalkeeper dive timer; 0 means standing
    diveX: 0,
    diveY: 0,
    speed: 0,
  };
}

export function movePlayer(player, dt, wantX, wantY, sprint) {
  const wantLength = Math.hypot(wantX, wantY);
  const tired = player.stamina < 25;
  const top = (sprint && !tired ? PLAYER.sprintSpeed : PLAYER.jogSpeed) * (tired ? 0.82 : 1);
  if (wantLength > 0.01) {
    player.vx += (wantX / wantLength) * PLAYER.accel * dt;
    player.vy += (wantY / wantLength) * PLAYER.accel * dt;
    player.facing = Math.atan2(wantY, wantX);
  }
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > top) {
    player.vx = (player.vx / speed) * top;
    player.vy = (player.vy / speed) * top;
  }
  player.vx *= Math.pow(PLAYER.friction, dt * 60);
  player.vy *= Math.pow(PLAYER.friction, dt * 60);
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.speed = Math.hypot(player.vx, player.vy);
  player.sprinting = sprint && wantLength > 0.01 && player.speed > PLAYER.jogSpeed * 0.9;
  if (player.sprinting) {
    player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrainPerSecond * dt);
  } else {
    player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegenPerSecond * dt);
  }
  // Bodies stay on the grass (keepers may step a little behind their line).
  const margin = player.role === 'GK' ? PITCH.goalDepth + 6 : 4;
  player.x = clamp(player.x, PITCH.x - margin, PITCH.x + PITCH.width + margin);
  player.y = clamp(player.y, PITCH.y - margin, PITCH.y + PITCH.height + margin);
}

// Keep two outfielders from standing inside each other.
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 3;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

export function goalMouthTop() {
  return PITCH.y + (PITCH.height - PITCH.goalMouth) / 2;
}

export function goalMouthBottom() {
  return PITCH.y + (PITCH.height + PITCH.goalMouth) / 2;
}

export function goalCenterY() {
  return PITCH.y + PITCH.height / 2;
}

// Advance the ball one tick. Returns an event: 'goal-left', 'goal-right',
// 'touchline', 'goal-line', 'bounce' or null.
export function stepBall(ball, dt, onBounce) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z <= 0) {
    // The ball is back on the grass: never let it sink below the pitch.
    // (An earlier version only checked while z was positive, so a fast
    // falling ball could tunnel under the grass, keep falling, and shrink
    // its shadow radius below zero — which threw in the renderer and
    // froze the whole match after a goal.)
    if (ball.z < 0 && ball.vz < -60 && onBounce) onBounce();
    ball.z = 0;
    ball.vz = 0;
  } else {
    ball.vz -= 260 * dt; // gravity pulls a rising shot back down
  }
  ball.vx *= Math.pow(BALL.friction, dt * 60);
  ball.vy *= Math.pow(BALL.friction, dt * 60);
  if (Math.hypot(ball.vx, ball.vy) < 6) {
    ball.vx = 0;
    ball.vy = 0;
  }
  ball.speed = Math.hypot(ball.vx, ball.vy);

  const inMouth = ball.y > goalMouthTop() && ball.y < goalMouthBottom();
  const leftLine = PITCH.x;
  const rightLine = PITCH.x + PITCH.width;

  // Goal mouths are open: a low ball crossing the line inside the mouth scores.
  if (ball.x < leftLine && inMouth && ball.z < 26) {
    return 'goal-left';
  }
  if (ball.x > rightLine && inMouth && ball.z < 26) {
    return 'goal-right';
  }
  // The net and the frame stop the ball anywhere else along the goal lines.
  if (ball.x - BALL.radius < leftLine && !inMouth) {
    ball.x = leftLine + BALL.radius;
    ball.vx = Math.abs(ball.vx) * BALL.wallBounce;
    return 'bounce';
  }
  if (ball.x + BALL.radius > rightLine && !inMouth) {
    ball.x = rightLine - BALL.radius;
    ball.vx = -Math.abs(ball.vx) * BALL.wallBounce;
    return 'bounce';
  }
  if (ball.y - BALL.radius < PITCH.y) {
    ball.y = PITCH.y + BALL.radius;
    ball.vy = Math.abs(ball.vy) * BALL.wallBounce;
    return 'touchline';
  }
  if (ball.y + BALL.radius > PITCH.y + PITCH.height) {
    ball.y = PITCH.y + PITCH.height - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * BALL.wallBounce;
    return 'touchline';
  }
  return null;
}

// Kick the ball in a direction. Power 0..1 sets speed and, for a shot,
// how high it rises off the grass.
export function kickBall(ball, angle, power, { chip = false } = {}) {
  const speed = BALL.shotMinSpeed + (BALL.shotMaxSpeed - BALL.shotMinSpeed) * power;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = chip ? BALL.chipHeight * (0.4 + power) : 0;
  ball.z = Math.max(ball.z, 0);
}
