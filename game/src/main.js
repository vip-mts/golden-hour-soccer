// Golden Hour Soccer — the entry point: the loop, the wiring, the pause
// and mute keys, and the ?shot= scenes the screenshots are taken from.
// The match logic lives in world.js; the drawing in render.js.

import { VIEW, PITCH } from './config.js';
import { goalCenterY } from './physics.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { Match } from './world.js';
import { Renderer } from './render.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const sounds = new SoundBank();
const input = new Input(canvas);
const match = new Match(sounds);
match.paused = false;
const renderer = new Renderer(canvas);
const status = document.getElementById('status');

// Screenshot scenes, the kit's ?shot= pattern: ?shot=start shows the
// title, ?shot=play a live midfield battle, ?shot=goal the celebration,
// ?shot=end the full-time screen. Each is the game rendering itself.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '1');
if (shot === 'start' || shot === 'play' || shot === 'goal' || shot === 'end') {
  match.applyShotMode(shot, seed);
}

// A tiny test hook for play-testing: the automation drives the real game
// through these (start the match, hold keys, read the score) and never
// draws anything itself.
window.__soccer = {
  match,
  start() {
    match.startMatch();
  },
  state() {
    return {
      phase: match.phase,
      score: [...match.score],
      clock: match.clockText(),
      minute: match.matchMinute(),
      ball: { x: Math.round(match.ball.x), y: Math.round(match.ball.y), speed: Math.round(match.ball.speed) },
      controlled: match.controlled ? { team: match.controlled.team, role: match.controlled.role, x: Math.round(match.controlled.x), y: Math.round(match.controlled.y), hasBall: match.controlled.hasBall } : null,
      foxes: match.players.filter((p) => p.team === 0).map((p) => ({ role: p.role, x: Math.round(p.x), y: Math.round(p.y) })),
    };
  },
};

function announce(text) {
  if (status) status.textContent = text;
}

let lastPhase = ''; // empty, so a ?shot=goal load still throws its confetti
let lastTime = performance.now();
let time = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  time += dt;

  // Mute and pause are global, whatever the phase.
  if (input.consumePressed('m')) {
    sounds.setMuted(!sounds.muted);
    announce(sounds.muted ? 'Sound muted' : 'Sound on');
  }
  if (input.consumePressed('p') && (match.phase === 'play' || match.phase === 'countdown')) {
    match.paused = !match.paused;
    sounds.click();
  }

  // A goal throws confetti over the goal it went in, once per goal.
  if (match.phase === 'goal' && lastPhase !== 'goal') {
    const gx = match.goalScorerTeam === 0 ? PITCH.x + PITCH.width : PITCH.x;
    renderer.burstConfetti(gx, goalCenterY(), 180);
    announce(`Goal! ${match.goalScorerName}. ${match.score[0]} - ${match.score[1]}`);
  }
  if (match.phase === 'fulltime' && lastPhase !== 'fulltime') {
    announce(`Full time. Foxes ${match.score[0]}, Sharks ${match.score[1]}. ${match.resultText()}`);
  }
  lastPhase = match.phase;

  // One bad frame must never freeze the match: log it and keep playing.
  try {
    if (!match.paused) {
      match.update(dt, input, now / 1000);
    }
    renderer.render(match, input, time, dt);
  } catch (error) {
    console.error('Golden Hour Soccer frame error:', error);
  }
  input.endFrame();
  requestAnimationFrame(frame);
}

announce('Golden Hour Soccer. Amber Foxes against Teal Sharks. Press Enter to kick off.');
requestAnimationFrame(frame);

// Keep the canvas crisp on any window: the page is a fixed 1280x720 stage
// scaled by CSS, so screenshots always show the same frame.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();
