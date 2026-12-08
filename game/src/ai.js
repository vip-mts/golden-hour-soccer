// Golden Hour Soccer — the brains off the ball: pressing, marking,
// supporting runs and the two goalkeepers. The human side's nearest player
// to the ball is controlled by the player; everyone else thinks here.

import { PITCH, PLAYER } from './config.js';
import { angleTo, clamp, distance, goalCenterY } from './physics.js';

// Where a player should stand when their team has the ball (attack shape)
// or does not (defensive shape), as pitch fractions from their own goal.
function shapeSpot(player, hasBall, ball) {
  const attack = hasBall;
  const base = { x: player.homeX, y: player.homeY };
  // The whole shape leans toward the ball: a team pushes up when it attacks
  // and drops off when it defends.
  const lean = attack ? 0.14 : -0.08;
  const ownGoalX = player.team === 0 ? PITCH.x : PITCH.x + PITCH.width;
  const dir = player.team === 0 ? 1 : -1;
  const x = clamp(base.x + dir * lean * PITCH.width + (ball.x - (PITCH.x + PITCH.width / 2)) * 0.16, PITCH.x + 20, PITCH.x + PITCH.width - 20);
  const y = clamp(base.y + (ball.y - base.y) * (attack ? 0.3 : 0.18), PITCH.y + 24, PITCH.y + PITCH.height - 24);
  void ownGoalX;
  return { x, y };
}

// Pick the outfielder on `team` closest to the ball; that is the presser.
export function nearestOutfielder(players, team, ball) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of players) {
    if (player.team !== team || player.role === 'GK') continue;
    const d = distance(player.x, player.y, ball.x, ball.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  return best;
}

export function nearestPlayer(players, team, ball) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of players) {
    if (player.team !== team) continue;
    const d = distance(player.x, player.y, ball.x, ball.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  return best;
}

// A goalkeeper holds the line between the ball and the middle of the goal,
// and throws themself at a shot that is coming in.
export function goalkeeperMove(keeper, ball, dt) {
  const ownGoalX = keeper.team === 0 ? PITCH.x : PITCH.x + PITCH.width;
  const dir = keeper.team === 0 ? 1 : -1;
  const lineX = ownGoalX + dir * 16;
  // Stand on the line between the posts, shaded toward the ball.
  const targetY = clamp(
    goalCenterY() + (ball.y - goalCenterY()) * 0.42,
    PITCH.y + (PITCH.height - 170) / 2 + 24,
    PITCH.y + (PITCH.height + 170) / 2 - 24,
  );
  let wantX = lineX - keeper.x;
  let wantY = targetY - keeper.y;

  // A shot on target: dive across the goal toward where it will arrive.
  const shotComing =
    ball.speed > 430 &&
    ((keeper.team === 0 && ball.vx < -120) || (keeper.team === 1 && ball.vx > 120)) &&
    ball.z < 30;
  if (shotComing && keeper.dive <= 0) {
    const timeToLine = Math.abs((ownGoalX - ball.x) / (ball.vx || 1));
    const arriveY = ball.y + ball.vy * timeToLine;
    if (Math.abs(arriveY - goalCenterY()) < 130 && timeToLine < 0.55) {
      keeper.dive = 0.55;
      keeper.diveX = (ownGoalX - keeper.x) * 0.4;
      keeper.diveY = clamp(arriveY - keeper.y, -150, 150);
    }
  }
  if (keeper.dive > 0) {
    keeper.dive -= dt;
    wantX = keeper.diveX * 3.2;
    wantY = keeper.diveY * 3.2;
    if (keeper.dive <= 0) {
      keeper.dive = 0;
      keeper.diveX = 0;
      keeper.diveY = 0;
    }
  }
  return { x: wantX, y: wantY, sprint: keeper.dive > 0 };
}

// One AI tick for a player who is not human-controlled. Returns a move
// vector and whether to sprint. `context` carries the match state.
export function aiMove(player, players, ball, context) {
  const { controlled, kickoffTeam, phase } = context;
  if (controlled === player || phase !== 'play') return { x: 0, y: 0, sprint: false };
  if (player.role === 'GK') return goalkeeperMove(player, ball, context.dt);

  const myTeamHasBall = ball.lastTouchTeam === player.team;
  const opponentHasBall = ball.lastTouchTeam === 1 - player.team;
  const loose = ball.lastTouchTeam === -1 || ball.speed > 260;

  // The nearest outfielder hunts the ball whenever it is loose or the
  // opponents have it; the second-nearest cuts the passing lane.
  const presser = nearestOutfielder(players, player.team, ball);
  const isPresser = presser === player;

  if (loose || opponentHasBall) {
    if (isPresser) {
      const d = distance(player.x, player.y, ball.x, ball.y);
      // Press hard, but hold off a step when very close so the carrier can
      // be tackled rather than barged through.
      const target = d < 26 ? { x: player.x, y: player.y } : ball;
      return {
        x: target.x - player.x,
        y: target.y - player.y,
        sprint: d > 130 && player.stamina > 30,
      };
    }
    // Second defender: stand between the ball and our goal, goal-side.
    const ownGoalX = player.team === 0 ? PITCH.x : PITCH.x + PITCH.width;
    const midX = (ball.x + ownGoalX) / 2;
    const midY = (ball.y + goalCenterY()) / 2;
    const spot = shapeSpot(player, false, ball);
    return {
      x: (midX * 0.45 + spot.x * 0.55) - player.x,
      y: (midY * 0.45 + spot.y * 0.55) - player.y,
      sprint: false,
    };
  }

  // We have the ball: off-the-ball players push into space. The striker
  // makes a run behind the defence; the mids offer a passing angle.
  const spot = shapeSpot(player, true, ball);
  let targetX = spot.x;
  let targetY = spot.y;
  if (player.role === 'ST') {
    const attackDir = player.team === 0 ? 1 : -1;
    const oppGoalX = player.team === 0 ? PITCH.x + PITCH.width : PITCH.x;
    targetX = clamp(spot.x + attackDir * 90, PITCH.x + 30, PITCH.x + PITCH.width - 30);
    // Drift away from the ball carrier to open a lane.
    if (Math.abs(ball.y - targetY) < 60) targetY += ball.y < goalCenterY() ? 70 : -70;
    void oppGoalX;
  }
  if (player.role === 'DF') {
    // The defender stays home and covers the counter-attack.
    targetX = spot.x;
    targetY = spot.y;
  }
  return { x: targetX - player.x, y: targetY - player.y, sprint: false };
}

// Pick the best teammate to pass to: prefer forward, open, and in space.
export function choosePassTarget(passer, players, ball) {
  const attackDir = passer.team === 0 ? 1 : -1;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of players) {
    if (mate.team !== passer.team || mate === passer || mate.role === 'GK') continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const d = Math.hypot(dx, dy);
    if (d < 30 || d > 560) continue;
    const forward = dx * attackDir;
    // Openness: how far the nearest opponent is from the receiver.
    let nearestOpponent = Infinity;
    for (const opp of players) {
      if (opp.team === passer.team) continue;
      nearestOpponent = Math.min(nearestOpponent, distance(mate.x, mate.y, opp.x, opp.y));
    }
    const score = forward * 0.9 + d * 0.25 + Math.min(nearestOpponent, 160) * 1.1 - Math.abs(dy) * 0.2;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// Where should a shot go? Aim for the far corner from the goalkeeper.
export function chooseShotAngle(shooter, keeper) {
  const goalX = shooter.team === 0 ? PITCH.x + PITCH.width : PITCH.x;
  const mouthTop = PITCH.y + (PITCH.height - 170) / 2;
  const mouthBottom = PITCH.y + (PITCH.height + 170) / 2;
  // Far post from the keeper's current spot.
  const farY = keeper.y < goalCenterY() ? mouthBottom - 18 : mouthTop + 18;
  const nearY = keeper.y < goalCenterY() ? mouthTop + 26 : mouthBottom - 26;
  const targetY = Math.abs(shooter.y - farY) > Math.abs(shooter.y - nearY) ? farY : nearY;
  const spread = 0.05;
  return angleTo(shooter.x, shooter.y, goalX, targetY) + (Math.random() - 0.5) * spread;
}

export function aimAtGoal(shooter) {
  const goalX = shooter.team === 0 ? PITCH.x + PITCH.width : PITCH.x;
  return angleTo(shooter.x, shooter.y, goalX, goalCenterY());
}

export { PLAYER };
