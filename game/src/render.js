// Golden Hour Soccer — everything the eye sees: the stadium, the pitch,
// the kits, the ball, the crowd, the confetti and every screen of the match.
// Nothing here decides the game; world.js does that.

import { BALL, COLORS, CROWD, MATCH, PITCH, TEAMS, VIEW } from './config.js';
import { clamp, goalCenterY, goalMouthBottom, goalMouthTop } from './physics.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.confetti = [];
    this.crowdSeed = [];
    this.buildCrowd();
    this.bannerText = '';
    this.bannerUntil = 0;
  }

  // The crowd is a fixed crowd: each seat has a colour and a phase, so the
  // stands read as people rather than noise, and jump together on a goal.
  buildCrowd() {
    let seed = 20261207;
    const random = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    const seats = [];
    const stand = (x0, y0, x1, y1, horizontal) => {
      const length = horizontal ? x1 - x0 : y1 - y0;
      const count = Math.floor(length / CROWD.dotGap);
      for (let row = 0; row < CROWD.rows; row++) {
        for (let i = 0; i < count; i++) {
          const along = (i + 0.5) * CROWD.dotGap;
          const across = 8 + row * 13;
          seats.push({
            x: horizontal ? x0 + along : x0 + across,
            y: horizontal ? y0 + across : y0 + along,
            color: CROWD.palette[Math.floor(random() * CROWD.palette.length)],
            phase: random() * Math.PI * 2,
            size: 3 + random() * 2.4,
          });
        }
      }
    };
    stand(20, 8, VIEW.width - 20, 8, true); // north stand
    stand(20, VIEW.height - 78, VIEW.width - 20, VIEW.height - 78, true); // south stand
    stand(8, 92, 8, VIEW.height - 92, false); // west stand
    stand(VIEW.width - 78, 92, VIEW.width - 78, VIEW.height - 92, false); // east stand
    this.crowdSeed = seats;
  }

  burstConfetti(x, y, count = 160) {
    const colors = ['#f59e0b', '#14b8a6', '#f8fafc', '#f43f5e', '#fbbf24', '#38bdf8'];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 120 + Math.random() * 320;
      this.confetti.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 160,
        size: 4 + Math.random() * 5,
        color: colors[Math.floor(Math.random() * colors.length)],
        spin: Math.random() * 8 - 4,
        rotation: Math.random() * Math.PI,
        life: 1.6 + Math.random() * 1.2,
      });
    }
  }

  updateConfetti(dt) {
    for (const piece of this.confetti) {
      piece.life -= dt;
      piece.vy += 520 * dt;
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.rotation += piece.spin * dt;
    }
    this.confetti = this.confetti.filter((p) => p.life > 0 && p.y < VIEW.height + 20);
  }

  // --- the stadium -------------------------------------------------------

  drawStands(ctx, time, excitement) {
    ctx.fillStyle = COLORS.stand;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Floodlight glow in the corners, the golden hour of the title.
    const glow = ctx.createRadialGradient(60, 30, 10, 60, 30, 260);
    glow.addColorStop(0, 'rgba(251,191,36,0.28)');
    glow.addColorStop(1, 'rgba(251,191,36,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 320, 200);
    const glow2 = ctx.createRadialGradient(VIEW.width - 60, 30, 10, VIEW.width - 60, 30, 260);
    glow2.addColorStop(0, 'rgba(251,191,36,0.28)');
    glow2.addColorStop(1, 'rgba(251,191,36,0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(VIEW.width - 320, 0, 320, 200);

    // The crowd: dots that bob gently, and jump when the stadium erupts.
    for (const seat of this.crowdSeed) {
      const jump = excitement * Math.max(0, Math.sin(time * 9 + seat.phase)) * 7;
      const bob = Math.sin(time * 1.6 + seat.phase) * 1.1;
      ctx.fillStyle = seat.color;
      ctx.beginPath();
      ctx.arc(seat.x, seat.y - jump - bob, seat.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Advertising boards between the stands and the pitch.
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(PITCH.x - 34, PITCH.y - 30, PITCH.width + 68, 16);
    ctx.fillRect(PITCH.x - 34, PITCH.y + PITCH.height + 14, PITCH.width + 68, 16);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GOLDEN HOUR COLA  •  MAKE.FUN  •  AMBER FOXES FC  •  TEAL SHARKS FC', PITCH.x + PITCH.width / 2, PITCH.y - 22);
    ctx.fillText('PLAY IT LIVE ON MAKEFUN.GG  •  NO FOULS, ONLY GOALS', PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height + 22);
  }

  drawPitch(ctx) {
    const { x, y, width, height } = PITCH;
    // Mowing stripes.
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 === 0 ? COLORS.grassA : COLORS.grassB;
      ctx.fillRect(x + (width / 10) * i, y, width / 10, height);
    }
    ctx.strokeStyle = COLORS.line;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x, y, width, height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(x + width / 2, y);
    ctx.lineTo(x + width / 2, y + height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + width / 2, y + height / 2, 68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COLORS.line;
    ctx.beginPath();
    ctx.arc(x + width / 2, y + height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes and spots, both ends.
    for (const side of [0, 1]) {
      const gx = side === 0 ? x : x + width;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(side === 0 ? x : x + width - 132, y + height / 2 - 158, 132, 316);
      ctx.strokeRect(side === 0 ? x : x + width - 58, y + height / 2 - 96, 58, 192);
      ctx.beginPath();
      ctx.arc(gx + dir * 96, y + height / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      // The arc outside the box.
      ctx.beginPath();
      ctx.arc(gx + dir * 132, y + height / 2, 58, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
      ctx.stroke();
      // Corner arcs.
      for (const cy of [y, y + height]) {
        ctx.beginPath();
        ctx.arc(gx, cy, 12, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  drawGoals(ctx) {
    const { x, y, width, height, goalDepth } = PITCH;
    const top = goalMouthTop();
    const bottom = goalMouthBottom();
    for (const side of [0, 1]) {
      const gx = side === 0 ? x : x + width;
      const out = side === 0 ? -goalDepth : goalDepth;
      // Net: a white mesh box behind the line.
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(side === 0 ? gx + out : gx, top, goalDepth, bottom - top);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 6; i++) {
        const ny = top + ((bottom - top) / 6) * i;
        ctx.beginPath();
        ctx.moveTo(side === 0 ? gx + out : gx, ny);
        ctx.lineTo(side === 0 ? gx : gx + out, ny);
        ctx.stroke();
      }
      for (let i = 0; i <= 3; i++) {
        const nx = (side === 0 ? gx + out : gx) + (goalDepth / 3) * i * (side === 0 ? 1 : 1);
        ctx.beginPath();
        ctx.moveTo(nx, top);
        ctx.lineTo(nx, bottom);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(gx, top);
      ctx.lineTo(gx + out, top);
      ctx.lineTo(gx + out, bottom);
      ctx.lineTo(gx, bottom);
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      for (const py of [top, bottom]) {
        ctx.beginPath();
        ctx.arc(gx, py, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // --- the players and the ball ------------------------------------------

  drawPlayer(ctx, player, time) {
    const team = TEAMS[player.team];
    const diving = player.dive > 0;
    const px = player.x + (diving ? player.diveX * 0.6 : 0);
    const py = player.y + (diving ? player.diveY * 0.6 : 0);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 13, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Control ring for the human's player, with a small arrow.
    if (player.controlled) {
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(px, py, 22 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(px, py - 30);
      ctx.lineTo(px - 6, py - 40);
      ctx.lineTo(px + 6, py - 40);
      ctx.closePath();
      ctx.fill();
    }
    // Body: a kit-coloured disc with a darker rim, number and facing tick.
    ctx.fillStyle = team.shirtDark;
    ctx.beginPath();
    ctx.arc(px, py, PLAYER_RADIUS_PLUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(px, py, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.number;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), px, py + 0.5);
    // Facing tick and sprint puffs.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + Math.cos(player.facing) * 14, py + Math.sin(player.facing) * 14);
    ctx.lineTo(px + Math.cos(player.facing) * 20, py + Math.sin(player.facing) * 20);
    ctx.stroke();
    if (player.sprinting) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(px - Math.cos(player.facing) * 18, py - Math.sin(player.facing) * 18, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // The keeper wears gloves: two white dots at the hands.
    if (player.role === 'GK') {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(px + Math.cos(player.facing) * 12 - 5, py + Math.sin(player.facing) * 12, 3.4, 0, Math.PI * 2);
      ctx.arc(px + Math.cos(player.facing) * 12 + 5, py + Math.sin(player.facing) * 12, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawBall(ctx, ball) {
    const lift = Math.max(0, ball.z);
    const scale = Math.max(0.2, 1 + lift / 160);
    const shadowX = ball.x;
    const shadowY = ball.y + 10;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(shadowX, shadowY, 10 * scale, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    const bx = ball.x;
    const by = ball.y - lift;
    // Classic panelled ball: white with dark patches, spinning as it rolls.
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(bx, by, BALL.radius * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    const spin = (ball.x * 0.05 + ball.y * 0.03) % (Math.PI * 2);
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(bx + Math.cos(spin) * 3.5, by + Math.sin(spin) * 3.5, 3.2 * scale, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      const a = spin + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.arc(bx + Math.cos(a) * 7.5, by + Math.sin(a) * 7.5, 1.8 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    // A fast ball gets a motion streak.
    if (ball.speed > 520) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx - (ball.vx / ball.speed) * 26, by - (ball.vy / ball.speed) * 26);
      ctx.lineTo(bx - (ball.vx / ball.speed) * 10, by - (ball.vy / ball.speed) * 10);
      ctx.stroke();
    }
  }

  // --- the furniture: scoreboard, meters, banners, screens ---------------

  drawScoreboard(ctx, match) {
    const cx = VIEW.width / 2;
    const top = 14;
    const width = 460;
    const height = 46;
    ctx.fillStyle = 'rgba(15,23,42,0.92)';
    roundRect(ctx, cx - width / 2, top, width, height, 10);
    ctx.fill();
    ctx.strokeStyle = COLORS.boardEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, cx - width / 2, top, width, height, 10);
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('FOX', cx - 78, top + 16);
    ctx.fillStyle = '#5eead4';
    ctx.textAlign = 'left';
    ctx.fillText('SHK', cx + 78, top + 16);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${match.score[0]}  –  ${match.score[1]}`, cx, top + 17);
    ctx.fillStyle = COLORS.muted;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(`${match.clockText()}   •   ${match.phase === 'fulltime' ? 'FULL TIME' : match.matchMinute() < 45 ? '1ST HALF' : '2ND HALF'}`, cx, top + 37);
  }

  drawMeters(ctx, match, input) {
    // Stamina of the controlled player, bottom left.
    const player = match.controlled;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    roundRect(ctx, 16, VIEW.height - 46, 210, 30, 8);
    ctx.fill();
    ctx.fillStyle = COLORS.muted;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('STAMINA', 26, VIEW.height - 31);
    const stamina = player ? player.stamina / 100 : 1;
    ctx.fillStyle = '#1e293b';
    roundRect(ctx, 96, VIEW.height - 38, 112, 14, 7);
    ctx.fill();
    ctx.fillStyle = stamina > 0.25 ? '#4ade80' : '#f87171';
    if (stamina > 0.01) {
      roundRect(ctx, 96, VIEW.height - 38, 112 * stamina, 14, 7);
      ctx.fill();
    }
    // Shot power while charging, bottom centre.
    if (match.charging) {
      const width = 260;
      const x = VIEW.width / 2 - width / 2;
      const y = VIEW.height - 58;
      ctx.fillStyle = 'rgba(15,23,42,0.9)';
      roundRect(ctx, x - 10, y - 18, width + 20, 40, 10);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SHOT POWER — release to shoot', VIEW.width / 2, y - 6);
      ctx.fillStyle = '#1e293b';
      roundRect(ctx, x, y + 4, width, 12, 6);
      ctx.fill();
      const power = match.charge;
      ctx.fillStyle = power < 0.5 ? '#fbbf24' : power < 0.8 ? '#fb923c' : '#ef4444';
      roundRect(ctx, x, y + 4, width * power, 12, 6);
      ctx.fill();
    }
    // Controls hint, bottom right.
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    roundRect(ctx, VIEW.width - 386, VIEW.height - 46, 370, 30, 8);
    ctx.fill();
    ctx.fillStyle = COLORS.muted;
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('WASD move  •  SHIFT sprint  •  SPACE shoot  •  X / click pass  •  M mute', VIEW.width - 26, VIEW.height - 31);
    void input;
  }

  drawCenterBanner(ctx, title, subtitle, time) {
    const pulse = 1 + Math.sin(time * 4) * 0.03;
    ctx.save();
    ctx.translate(VIEW.width / 2, 300);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = 'rgba(15,23,42,0.82)';
    roundRect(ctx, -300, -64, 600, 128, 18);
    ctx.fill();
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 3;
    roundRect(ctx, -300, -64, 600, 128, 18);
    ctx.stroke();
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 0, -12);
    if (subtitle) {
      ctx.fillStyle = COLORS.text;
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText(subtitle, 0, 36);
    }
    ctx.restore();
  }

  drawTitle(ctx, match, time) {
    ctx.fillStyle = 'rgba(2,6,23,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('MAKE.FUN  •  BEST SOCCER GAME', VIEW.width / 2, 128);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 76px system-ui, sans-serif';
    ctx.fillText('GOLDEN HOUR', VIEW.width / 2, 196);
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('SOCCER', VIEW.width / 2, 276);
    ctx.fillStyle = COLORS.muted;
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Two minutes. Ninety minutes on the clock. One golden hour under the lights.', VIEW.width / 2, 330);
    // The two teams, as cards.
    teamCard(ctx, VIEW.width / 2 - 250, 380, TEAMS[0], 'HOME');
    teamCard(ctx, VIEW.width / 2 + 30, 380, TEAMS[1], 'AWAY');
    const blink = Math.sin(time * 3.4) > -0.2;
    if (blink) {
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText('CLICK OR PRESS ENTER TO KICK OFF', VIEW.width / 2, 540);
    }
    ctx.fillStyle = COLORS.muted;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('WASD / arrows — move    •    SHIFT — sprint (stamina)    •    SPACE — charge a shot', VIEW.width / 2, 584);
    ctx.fillText('X or click — pass (click near the goal to shoot)    •    P — pause    •    M — mute', VIEW.width / 2, 610);
    void match;
  }

  drawFullTime(ctx, match) {
    ctx.fillStyle = 'rgba(2,6,23,0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const cx = VIEW.width / 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('FULL TIME  •  GOLDEN HOUR SOCCER', cx, 108);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.fillText(match.resultText(), cx, 168);
    ctx.font = 'bold 72px system-ui, sans-serif';
    ctx.fillText(`${TEAMS[0].short}  ${match.score[0]} – ${match.score[1]}  ${TEAMS[1].short}`, cx, 246);
    // Scorers and the numbers behind the game.
    ctx.fillStyle = COLORS.muted;
    ctx.font = '16px system-ui, sans-serif';
    let y = 316;
    for (let team = 0; team < 2; team++) {
      for (const goal of match.scorers[team]) {
        ctx.fillText(`${goal.minute}'  ${goal.name}`, cx, y);
        y += 26;
      }
    }
    if (match.scorers[0].length === 0 && match.scorers[1].length === 0) {
      ctx.fillText('No goals — a goalless draw under the lights.', cx, y);
      y += 26;
    }
    y += 14;
    const totalPossession = Math.max(1, match.possessionSeconds[0] + match.possessionSeconds[1]);
    const foxShare = Math.round((match.possessionSeconds[0] / totalPossession) * 100);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(`Shots  ${match.shots[0]} – ${match.shots[1]}    •    On target  ${match.shotsOnTarget[0]} – ${match.shotsOnTarget[1]}    •    Possession  ${foxShare}% – ${100 - foxShare}%`, cx, y);
    const blink = Math.sin(performance.now() / 300) > -0.2;
    if (blink) {
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 21px system-ui, sans-serif';
      ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', cx, y + 56);
    }
  }

  render(match, input, time, dt) {
    const ctx = this.ctx;
    this.updateConfetti(dt);
    const excitement = Math.max(match.celebration, match.phase === 'goal' ? 0.9 : 0);
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    this.drawStands(ctx, time, excitement);
    this.drawPitch(ctx);
    this.drawGoals(ctx);
    // Goal flash: the net glows gold for a moment after a goal.
    if (match.phase === 'goal' && match.goalScorerTeam >= 0) {
      const gx = match.goalScorerTeam === 0 ? PITCH.x + PITCH.width : PITCH.x;
      const alpha = 0.25 + Math.sin(time * 8) * 0.12;
      ctx.fillStyle = `rgba(251,191,36,${alpha.toFixed(3)})`;
      const top = goalMouthTop();
      ctx.fillRect(gx - (match.goalScorerTeam === 0 ? 0 : PITCH.goalDepth), top, PITCH.goalDepth, goalMouthBottom() - top);
    }
    for (const player of match.players) this.drawPlayer(ctx, player, time);
    this.drawBall(ctx, match.ball);
    // Confetti rains over the goal end.
    for (const piece of this.confetti) {
      ctx.save();
      ctx.translate(piece.x, piece.y);
      ctx.rotate(piece.rotation);
      ctx.globalAlpha = clamp(piece.life, 0, 1);
      ctx.fillStyle = piece.color;
      ctx.fillRect(-piece.size / 2, -piece.size / 2, piece.size, piece.size * 0.6);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    this.drawScoreboard(ctx, match);
    if (match.phase === 'play' || match.phase === 'countdown' || match.phase === 'goal') {
      this.drawMeters(ctx, match, input);
    }
    if (match.phase === 'countdown') {
      const count = Math.ceil(MATCH.kickoffCountdownSeconds - match.phaseTime);
      this.drawCenterBanner(ctx, count > 0 ? String(count) : 'PLAY!', match.kickoffTeam === 0 ? 'Foxes to kick off' : 'Sharks to kick off', time);
    }
    if (match.phase === 'goal') {
      const scorerTeam = TEAMS[match.goalScorerTeam];
      this.drawCenterBanner(ctx, 'GOAL!', `${scorerTeam.name} — ${match.goalScorerName}  •  ${match.score[0]} – ${match.score[1]}`, time);
    }
    if (match.phase === 'title') this.drawTitle(ctx, match, time);
    if (match.phase === 'fulltime') this.drawFullTime(ctx, match);
    if (match.paused) {
      ctx.fillStyle = 'rgba(2,6,23,0.55)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      this.drawCenterBanner(ctx, 'PAUSED', 'Press P to resume', time);
    }
  }
}

const PLAYER_RADIUS_PLUS = 17;

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function teamCard(ctx, x, y, team, label) {
  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  roundRect(ctx, x, y, 220, 108, 12);
  ctx.fill();
  ctx.strokeStyle = team.shirt;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, 220, 108, 12);
  ctx.stroke();
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(x + 34, y + 34, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.number;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(team.short, x + 34, y + 34);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(team.name, x + 64, y + 28);
  ctx.fillStyle = COLORS.muted;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(label, x + 64, y + 52);
  ctx.fillText('5-a-side  •  4 outfield + keeper', x + 20, y + 84);
}
