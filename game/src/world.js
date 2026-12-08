// Golden Hour Soccer — the match itself: phases, the clock, kickoffs,
// possession, tackles, passes, shots, throw-ins and the full-time whistle.
// Rendering lives in render.js; this file decides what happens.

import { BALL, MATCH, PITCH, PLAYER, TEAMS } from './config.js';
import { aiMove, choosePassTarget, chooseShotAngle, nearestOutfielder, nearestPlayer } from './ai.js';
import { clamp, distance, goalCenterY, goalMouthBottom, goalMouthTop, kickBall, makeBall, makePlayer, movePlayer, separatePlayers, stepBall } from './physics.js';
import { FORMATION } from './config.js';

export class Match {
  constructor(sounds) {
    this.sounds = sounds;
    this.phase = 'title'; // title | countdown | play | goal | fulltime
    this.phaseTime = 0;
    this.clockSeconds = 0; // real seconds played
    this.score = [0, 0];
    this.scorers = [[], []]; // names and minutes, for the full-time screen
    this.shots = [0, 0];
    this.shotsOnTarget = [0, 0];
    this.possessionSeconds = [0, 0];
    this.kickoffTeam = 0;
    this.goalScorerTeam = -1;
    this.goalScorerName = '';
    this.lastEvent = '';
    this.ball = makeBall();
    this.players = [];
    this.controlled = null;
    this.charge = 0; // shot charge 0..1 while Space is held
    this.charging = false;
    this.celebration = 0; // crowd excitement 0..1, decays after a goal
    this.attract = false; // demo mode: the AI plays both sides
    this.shotMode = null; // 'start' | 'play' | 'goal' | 'end' for screenshots
    this.seed = 1;
    this.possessionSince = 0; // when the current holder won the ball
    this.lastAiShotAt = -10; // the AI shoots at most once a moment
    this.resetTeams();
  }

  resetTeams() {
    this.players = [];
    for (let team = 0; team < 2; team++) {
      for (const spot of FORMATION) {
        this.players.push(makePlayer(team, spot, TEAMS[team]));
      }
    }
  }

  teamName(team) {
    return TEAMS[team].name;
  }

  matchMinute() {
    return Math.min(MATCH.matchMinutes, Math.floor((this.clockSeconds / MATCH.realSeconds) * MATCH.matchMinutes));
  }

  clockText() {
    const minute = this.matchMinute();
    const seconds = Math.floor(((this.clockSeconds / MATCH.realSeconds) * MATCH.matchMinutes - minute) * 60);
    return `${String(minute).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  // Put everyone back on their spots and the ball on the centre spot.
  // The conceding team kicks off.
  kickoff(team) {
    this.kickoffTeam = team;
    this.resetTeams();
    this.ball = makeBall();
    this.ball.lastTouchTeam = team;
    this.controlled = null;
    this.charge = 0;
    this.charging = false;
    // The kickoff taker stands over the ball, a team-mate beside them.
    const taker = this.players.find((p) => p.team === team && p.role === 'ST');
    const mate = this.players.find((p) => p.team === team && p.role === 'LM');
    if (taker) {
      taker.x = PITCH.x + PITCH.width / 2 - (team === 0 ? 26 : -26);
      taker.y = goalCenterY();
      taker.hasBall = true;
    }
    if (mate) {
      mate.x = PITCH.x + PITCH.width / 2 - (team === 0 ? 60 : -60);
      mate.y = goalCenterY() + 44;
    }
    this.ball.x = PITCH.x + PITCH.width / 2;
    this.ball.y = goalCenterY();
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.z = 0;
  }

  startMatch() {
    this.score = [0, 0];
    this.scorers = [[], []];
    this.shots = [0, 0];
    this.shotsOnTarget = [0, 0];
    this.possessionSeconds = [0, 0];
    this.clockSeconds = 0;
    this.goalScorerTeam = -1;
    this.kickoff(0);
    this.setPhase('countdown');
    this.sounds.whistle('short');
  }

  setPhase(phase) {
    this.phase = phase;
    this.phaseTime = 0;
  }

  // --- deterministic scenes for the screenshots (the kit's ?shot= pattern):
  // the game renders itself in each state; nothing here draws a picture.
  applyShotMode(mode, seed) {
    this.shotMode = mode;
    this.seed = seed || 1;
    this.attract = true;
    if (mode === 'start') {
      this.phase = 'title';
      this.kickoff(0);
    } else if (mode === 'play') {
      this.score = [1, 0];
      this.clockSeconds = 46;
      this.kickoff(1);
      this.setPhase('play');
      // A live midfield battle: ball loose near the right wing, both teams
      // chasing it, so the frame reads as a game in full flow.
      this.ball.x = PITCH.x + PITCH.width * 0.72;
      this.ball.y = PITCH.y + PITCH.height * 0.3;
      this.ball.vx = 190;
      this.ball.vy = 60;
      this.ball.lastTouchTeam = -1;
      this.scorers = [[{ name: 'No. 9 — Foxes striker', minute: 23 }], []];
    } else if (mode === 'goal') {
      this.score = [2, 1];
      this.clockSeconds = 71;
      this.goalScorerTeam = 0;
      this.goalScorerName = 'No. 9 — Foxes striker';
      this.celebration = 1;
      this.setPhase('goal');
      this.ball.x = PITCH.x + PITCH.width - 30;
      this.ball.y = goalCenterY() + 12;
      this.ball.z = 0;
      this.ball.vx = 0;
      this.ball.vy = 0;
      this.scorers = [
        [{ name: 'No. 9 — Foxes striker', minute: 23 }, { name: 'No. 9 — Foxes striker', minute: 63 }],
        [{ name: 'No. 11 — Sharks winger', minute: 41 }],
      ];
    } else if (mode === 'end') {
      this.score = [3, 2];
      this.clockSeconds = MATCH.realSeconds;
      this.setPhase('fulltime');
      this.scorers = [
        [
          { name: 'No. 9 — Foxes striker', minute: 23 },
          { name: 'No. 7 — Foxes midfielder', minute: 58 },
          { name: 'No. 9 — Foxes striker', minute: 79 },
        ],
        [
          { name: 'No. 11 — Sharks winger', minute: 41 },
          { name: 'No. 9 — Sharks striker', minute: 66 },
        ],
      ];
      this.shots = [11, 9];
      this.shotsOnTarget = [6, 5];
      this.possessionSeconds = [68, 52];
    }
  }

  // The human controls the outfielder nearest the ball on the Foxes, unless
  // the ball is dead or the demo is running.
  pickControlled() {
    if (this.phase !== 'play' || this.attract) {
      if (this.controlled) this.controlled.controlled = false;
      this.controlled = null;
      return;
    }
    const best = nearestOutfielder(this.players, 0, this.ball);
    if (best !== this.controlled) {
      if (this.controlled) this.controlled.controlled = false;
      this.controlled = best;
      if (best) best.controlled = true;
    }
  }

  // Who has the ball: the closest player inside the control radius, when
  // the ball is on the ground and slow enough to trap.
  updatePossession(now) {
    const ball = this.ball;
    const trappable = ball.z < 14 && ball.speed < 420;
    let holder = null;
    if (trappable) {
      let best = Infinity;
      for (const player of this.players) {
        if (player.dive > 0) continue;
        const d = distance(player.x, player.y, ball.x, ball.y);
        if (d < BALL.controlRadius + 6 && d < best) {
          best = d;
          holder = player;
        }
      }
    }
    for (const player of this.players) player.hasBall = false;
    if (holder) {
      if (this.ball.lastTouch !== holder) this.possessionSince = now;
      holder.hasBall = true;
      ball.lastTouch = holder;
      ball.lastTouchTeam = holder.team;
      // The ball rides at the dribbler's feet, a step ahead of them.
      const angle = holder.speed > 20 ? Math.atan2(holder.vy, holder.vx) : holder.facing;
      ball.x = holder.x + Math.cos(angle) * BALL.dribbleOffset;
      ball.y = holder.y + Math.sin(angle) * BALL.dribbleOffset;
      ball.z = 0;
      ball.vx = holder.vx;
      ball.vy = holder.vy;
      ball.speed = holder.speed;
    }
    void now;
  }

  // A defender who reaches the carrier wins the ball; the carrier keeps it
  // if the defender is on cooldown or arrives from behind at full sprint.
  tryTackles(now) {
    const carrier = this.players.find((p) => p.hasBall);
    if (!carrier) return;
    // A fresh trap is safe for a heartbeat: a tackle should be earned,
    // not a coin flip the instant the ball arrives.
    if (now - this.possessionSince < 0.7) return;
    for (const opp of this.players) {
      if (opp.team === carrier.team || opp.role === 'GK') continue;
      if (now - opp.tackleAt < PLAYER.tackleCooldownSeconds) continue;
      const d = distance(opp.x, opp.y, carrier.x, carrier.y);
      if (d < PLAYER.radius * 2 + 2) {
        opp.tackleAt = now;
        const stealChance = opp === nearestOutfielder(this.players, opp.team, this.ball) ? 0.62 : 0.4;
        if (Math.random() < stealChance) {
          carrier.hasBall = false;
          opp.hasBall = true;
          this.ball.lastTouch = opp;
          this.ball.lastTouchTeam = opp.team;
          this.ball.vx = opp.vx * 0.4;
          this.ball.vy = opp.vy * 0.4;
          this.lastEvent = 'tackle';
          this.sounds.kick(0.25);
          return;
        }
      }
    }
  }

  passFrom(passer, now, targetPoint = null) {
    if (now - passer.passAt < PLAYER.passCooldownSeconds) return false;
    passer.passAt = now;
    let target = null;
    let angle;
    if (targetPoint) {
      angle = Math.atan2(targetPoint.y - passer.y, targetPoint.x - passer.x);
      // A click toward the goal is a shot, not a pass.
      const goalX = passer.team === 0 ? PITCH.x + PITCH.width : PITCH.x;
      if (Math.abs(targetPoint.x - goalX) < 120 && Math.abs(targetPoint.y - goalCenterY()) < 130) {
        this.shootFrom(passer, now, 0.65, targetPoint.y);
        return true;
      }
    } else {
      target = choosePassTarget(passer, this.players, this.ball);
      if (!target) return false;
      angle = Math.atan2(target.y - passer.y, target.x - passer.x);
    }
    passer.hasBall = false;
    const ball = this.ball;
    ball.vx = Math.cos(angle) * BALL.passSpeed;
    ball.vy = Math.sin(angle) * BALL.passSpeed;
    ball.vz = 0;
    ball.lastTouch = passer;
    ball.lastTouchTeam = passer.team;
    this.sounds.kick(0.35);
    this.lastEvent = 'pass';
    void target;
    return true;
  }

  shootFrom(shooter, now, power, aimY = null) {
    const ball = this.ball;
    const keeper = this.players.find((p) => p.team === 1 - shooter.team && p.role === 'GK');
    let angle;
    if (aimY !== null) {
      const goalX = shooter.team === 0 ? PITCH.x + PITCH.width : PITCH.x;
      angle = Math.atan2(aimY - shooter.y, goalX - shooter.x);
    } else if (keeper) {
      angle = chooseShotAngle(shooter, keeper);
    } else {
      angle = Math.atan2(goalCenterY() - shooter.y, (shooter.team === 0 ? PITCH.x + PITCH.width : PITCH.x) - shooter.x);
    }
    shooter.hasBall = false;
    this.shots[shooter.team] += 1;
    // A shot on target is one heading inside the mouth; the keeper decides
    // the rest when it arrives.
    const goalX = shooter.team === 0 ? PITCH.x + PITCH.width : PITCH.x;
    const arriveY = shooter.y + Math.tan(angle) * (goalX - shooter.x);
    if (arriveY > goalMouthTop() + 6 && arriveY < goalMouthBottom() - 6) {
      this.shotsOnTarget[shooter.team] += 1;
    }
    kickBall(ball, angle, power, { chip: power > 0.55 });
    ball.lastTouch = shooter;
    ball.lastTouchTeam = shooter.team;
    this.sounds.kick(0.5 + power * 0.5);
    this.lastEvent = 'shot';
    void now;
  }

  onGoal(scoringTeam, now) {
    const scorer = this.players.find((p) => p.team === scoringTeam && p.hasBall) ||
      this.players.find((p) => p.team === scoringTeam && p.role === 'ST');
    const minute = this.matchMinute();
    const scorerName = scorer ? `No. ${scorer.number} — ${TEAMS[scoringTeam].short === 'FOX' ? 'Foxes' : 'Sharks'} ${scorer.role === 'ST' ? 'striker' : scorer.role === 'GK' ? 'keeper' : 'midfielder'}` : '';
    this.score[scoringTeam] += 1;
    this.scorers[scoringTeam].push({ name: scorerName, minute });
    this.goalScorerTeam = scoringTeam;
    this.goalScorerName = scorerName;
    this.celebration = 1;
    this.setPhase('goal');
    this.sounds.goalHorn();
    this.sounds.cheer();
    this.sounds.whistle('double');
    void now;
  }

  restartAfterGoal() {
    this.kickoff(1 - this.goalScorerTeam);
    this.setPhase('countdown');
  }

  // A ball over the touchline is a throw-in for the other team; over the
  // goal line outside the mouth it is a goal kick for the defenders.
  restartOutOfBounds(event) {
    const lastTeam = this.ball.lastTouchTeam;
    if (event === 'touchline') {
      const team = lastTeam === -1 ? 0 : 1 - lastTeam;
      this.ball.vx = 0;
      this.ball.vy = 0;
      this.ball.x = clamp(this.ball.x, PITCH.x + 30, PITCH.x + PITCH.width - 30);
      this.ball.lastTouchTeam = team;
      this.lastEvent = 'throw-in';
    } else {
      const team = lastTeam === -1 ? 0 : 1 - lastTeam;
      const defending = team;
      const goalX = defending === 0 ? PITCH.x + 60 : PITCH.x + PITCH.width - 60;
      this.ball.x = goalX;
      this.ball.y = goalCenterY() + (this.ball.y < goalCenterY() ? -90 : 90);
      this.ball.vx = 0;
      this.ball.vy = 0;
      this.ball.lastTouchTeam = defending;
      this.lastEvent = 'goal-kick';
    }
  }

  // The AI side shoots when it is close and the lane is open, and passes
  // when a team-mate is better placed.
  aiDecisions(now, dt) {
    void dt;
    for (const player of this.players) {
      if (!player.hasBall) continue;
      if (player.team === 0 && !this.attract) continue; // the human decides
      const goalX = player.team === 0 ? PITCH.x + PITCH.width : PITCH.x;
      const distToGoal = Math.abs(goalX - player.x);
      const keeper = this.players.find((p) => p.team === 1 - player.team && p.role === 'GK');
      const keeperDist = keeper ? distance(player.x, player.y, keeper.x, keeper.y) : 999;
      const inRange = distToGoal < 330 && Math.abs(player.y - goalCenterY()) < 190;
      if (inRange && now - this.lastAiShotAt > 1.6 && Math.random() < dt * 2.2) {
        const power = clamp(1 - distToGoal / 420, 0.45, 0.95);
        this.lastAiShotAt = now;
        this.shootFrom(player, now, power);
        return;
      }
      // Pass when a team-mate is clearly better placed, or under pressure.
      const presser = nearestOutfielder(this.players, 1 - player.team, this.ball);
      const pressure = presser ? distance(player.x, player.y, presser.x, presser.y) : 999;
      const target = choosePassTarget(player, this.players, this.ball);
      if (target && (pressure < 46 ? Math.random() < dt * 1.6 : Math.random() < dt * 0.25)) {
        this.passFrom(player, now);
        return;
      }
      void keeperDist;
    }
  }

  update(dt, input, now) {
    this.phaseTime += dt;
    if (this.phase === 'title') {
      if (input.consumePressed('enter') || input.consumeClick()) {
        this.sounds.unlock();
        this.sounds.click();
        this.startMatch();
      }
      return;
    }
    if (this.phase === 'fulltime') {
      if (input.consumePressed('r', 'enter') || input.consumeClick()) {
        this.sounds.click();
        this.startMatch();
      }
      return;
    }
    if (this.phase === 'countdown') {
      if (this.phaseTime >= MATCH.kickoffCountdownSeconds) {
        this.setPhase('play');
        this.sounds.whistle('short');
      }
      return;
    }
    if (this.phase === 'goal') {
      this.celebration = Math.max(0, this.celebration - dt * 0.35);
      if (this.phaseTime >= MATCH.goalCelebrationSeconds) this.restartAfterGoal();
      // Let the ball settle in the net and the players drift back.
      stepBall(this.ball, dt, null);
      return;
    }

    // --- phase 'play' ---
    this.clockSeconds += dt;
    if (this.ball.lastTouchTeam === 0 || this.ball.lastTouchTeam === 1) {
      this.possessionSeconds[this.ball.lastTouchTeam] += dt;
    }
    if (this.clockSeconds >= MATCH.realSeconds) {
      this.clockSeconds = MATCH.realSeconds;
      this.setPhase('fulltime');
      this.sounds.whistle('long');
      return;
    }

    this.pickControlled();
    this.updatePossession(now);

    // Human input on the controlled player.
    if (this.controlled) {
      const move = input.moveVector();
      const sprint = input.held('shift');
      movePlayer(this.controlled, dt, move.x, move.y, sprint);
      if (this.controlled.hasBall) {
        if (input.held(' ')) {
          this.charging = true;
          this.charge = Math.min(1, this.charge + dt * 1.4);
        } else if (this.charging) {
          this.shootFrom(this.controlled, now, 0.25 + this.charge * 0.75);
          this.charging = false;
          this.charge = 0;
        }
        if (input.consumePressed('x')) this.passFrom(this.controlled, now);
        if (input.consumeClick()) this.passFrom(this.controlled, now, { x: input.pointer.x, y: input.pointer.y });
      } else {
        this.charging = false;
        this.charge = 0;
        if (input.consumeClick()) {
          // Clicking without the ball calls the nearest Fox to press.
          this.lastEvent = 'press';
        }
      }
    }

    // Everyone else thinks.
    for (const player of this.players) {
      if (player === this.controlled) continue;
      const context = { controlled: this.controlled, kickoffTeam: this.kickoffTeam, phase: this.phase, dt };
      const move = aiMove(player, this.players, this.ball, context);
      const length = Math.hypot(move.x, move.y);
      const nx = length > 0.01 ? move.x / length : 0;
      const ny = length > 0.01 ? move.y / length : 0;
      movePlayer(player, dt, nx, ny, move.sprint && length > 40);
    }
    separatePlayers(this.players);
    this.aiDecisions(now, dt);
    this.tryTackles(now);

    // The ball flies, bounces and sometimes scores.
    const event = stepBall(this.ball, dt, () => this.sounds.bounce());
    if (event === 'goal-left') {
      this.onGoal(1, now); // the Sharks attack the left goal
    } else if (event === 'goal-right') {
      this.onGoal(0, now); // the Foxes attack the right goal
    } else if (event === 'touchline' || event === 'goal-line') {
      this.sounds.bounce();
      this.restartOutOfBounds(event);
    } else if (event === 'bounce') {
      this.sounds.bounce();
    }

    // A keeper who smothers a shot earns the groan of the crowd.
    if (this.lastEvent === 'shot') {
      const keeper = this.players.find((p) => p.role === 'GK' && p.team !== this.ball.lastTouchTeam);
      if (keeper && distance(keeper.x, keeper.y, this.ball.x, this.ball.y) < 34 && this.ball.speed < 200) {
        this.sounds.save();
        this.lastEvent = 'save';
      }
    }
  }

  resultText() {
    if (this.score[0] > this.score[1]) return 'AMBER FOXES WIN';
    if (this.score[1] > this.score[0]) return 'TEAL SHARKS WIN';
    return 'IT IS A DRAW';
  }
}
