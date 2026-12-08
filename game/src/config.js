// Golden Hour Soccer — tuning and team definitions.
// One job: every number the game balances on, in one place.

export const VIEW = { width: 1280, height: 720 };

// The pitch sits inside the stands; the crowd ring is the frame around it.
export const PITCH = {
  x: 115,
  y: 92,
  width: 1050,
  height: 536,
  goalDepth: 26,
  goalMouth: 170, // vertical opening of each goal
};

export const MATCH = {
  realSeconds: 120, // a full match lasts two real minutes
  matchMinutes: 90, // shown on the clock as 00:00 -> 90:00
  goalCelebrationSeconds: 3.0,
  kickoffCountdownSeconds: 1.2,
};

export const BALL = {
  radius: 9,
  friction: 0.985, // per physics tick at 60 Hz
  wallBounce: 0.62,
  maxSpeed: 980,
  dribbleOffset: 16, // ball sits this far ahead of the dribbler's feet
  controlRadius: 22, // how close a player must be to trap the ball
  shotMinSpeed: 420,
  shotMaxSpeed: 940,
  passSpeed: 520,
  chipHeight: 46, // a full-power shot leaves the ground
};

export const PLAYER = {
  radius: 15,
  jogSpeed: 205,
  sprintSpeed: 305,
  accel: 1500,
  friction: 0.86,
  staminaMax: 100,
  sprintDrainPerSecond: 26,
  staminaRegenPerSecond: 15,
  tackleCooldownSeconds: 0.9,
  passCooldownSeconds: 0.45,
};

export const TEAMS = [
  {
    id: 'foxes',
    name: 'AMBER FOXES',
    short: 'FOX',
    shirt: '#f59e0b',
    shirtDark: '#b45309',
    shorts: '#78350f',
    socks: '#fbbf24',
    number: '#1c1917',
    attacksRight: true,
    home: true,
  },
  {
    id: 'sharks',
    name: 'TEAL SHARKS',
    short: 'SHK',
    shirt: '#14b8a6',
    shirtDark: '#0f766e',
    shorts: '#134e4a',
    socks: '#5eead4',
    number: '#f0fdfa',
    attacksRight: false,
    home: false,
  },
];

// 5-a-side: one keeper and four outfielders. Spots are fractions of the pitch
// from the team's own goal line (x) and from the top touchline (y).
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.5, number: 1 },
  { role: 'DF', x: 0.26, y: 0.5, number: 4 },
  { role: 'LM', x: 0.48, y: 0.22, number: 7 },
  { role: 'RM', x: 0.48, y: 0.78, number: 11 },
  { role: 'ST', x: 0.68, y: 0.5, number: 9 },
];

export const CROWD = {
  rows: 5,
  dotGap: 13,
  palette: ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e2e8f0', '#a78bfa'],
};

export const COLORS = {
  grassA: '#3f9e4d',
  grassB: '#379141',
  line: 'rgba(255,255,255,0.92)',
  stand: '#1e293b',
  standEdge: '#334155',
  board: '#0f172a',
  boardEdge: '#f59e0b',
  text: '#f8fafc',
  muted: '#cbd5e1',
  gold: '#fbbf24',
};
