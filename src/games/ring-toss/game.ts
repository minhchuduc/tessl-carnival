import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const RINGS_PER_ROUND = 10;
/** Seconds a ring spends in the air. */
export const FLIGHT_TIME = 0.5;
/** How close to a bottle's neck, in pixels, a ring has to land to score. */
export const NECK_RADIUS = 12;
/** How far, in pixels, the aim drifts from the pointer. */
export const WOBBLE = 24;
export const THROWER = { x: WIDTH / 2, y: HEIGHT - 30 } as const;
const COLUMNS = 5;
const COLUMN_SPACING = 100;
/** Back row first: bottles further back are smaller and score more. */
const ROWS = [
  { y: 130, scale: 0.7, points: 30 },
  { y: 200, scale: 0.85, points: 20 },
  { y: 270, scale: 1, points: 10 },
];

export interface Bottle {
  /** Where the neck is, which is where a ring has to land. */
  x: number;
  y: number;
  scale: number;
  points: number;
}

export interface Ring {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  /** Seconds since the ring was thrown. */
  age: number;
}

export interface Landing {
  x: number;
  y: number;
  /** The bottle the ring landed on, or undefined for a miss. */
  bottle?: Bottle;
  age: number;
}

export interface RingTossState {
  bottles: Bottle[];
  flying: Ring[];
  landings: Landing[];
  rings: number;
  score: number;
  /** Seconds since the round started; drives the aim's wobble. */
  time: number;
  phase: 'playing' | 'over';
}

export function createState(): RingTossState {
  const left = WIDTH / 2 - (COLUMN_SPACING * (COLUMNS - 1)) / 2;
  const bottles = ROWS.flatMap((row) =>
    Array.from({ length: COLUMNS }, (_, i) => ({
      x: left + COLUMN_SPACING * i,
      y: row.y,
      scale: row.scale,
      points: row.points,
    })),
  );
  return {
    bottles,
    flying: [],
    landings: [],
    rings: RINGS_PER_ROUND,
    score: 0,
    time: 0,
    phase: 'playing',
  };
}

/** How far the aim has drifted from the pointer at `time` seconds into the round. */
export function wobble(time: number): { x: number; y: number } {
  return { x: Math.sin(time * 2.7) * WOBBLE, y: Math.cos(time * 1.9) * WOBBLE * 0.5 };
}

/** Where a ring thrown now at the pointer would land. */
export function landingPoint(state: RingTossState, aimX: number, aimY: number) {
  const drift = wobble(state.time);
  return { x: aimX + drift.x, y: aimY + drift.y };
}

/** The bottle whose neck a ring landing at (x, y) rings, if any. */
export function bottleAt(bottles: readonly Bottle[], x: number, y: number): Bottle | undefined {
  return bottles.find((b) => Math.hypot(x - b.x, y - b.y) <= NECK_RADIUS * b.scale);
}

/** Throws one ring towards the aim. Returns false if nothing was thrown. */
export function throwRing(state: RingTossState, aimX: number, aimY: number): boolean {
  if (state.phase !== 'playing' || state.rings === 0) return false;
  const to = landingPoint(state, aimX, aimY);
  state.flying.push({ fromX: THROWER.x, fromY: THROWER.y, toX: to.x, toY: to.y, age: 0 });
  state.rings -= 1;
  return true;
}

/** Where a ring is in the air: a straight line to its landing point, lifted into an arc. */
export function ringPosition(ring: Ring): { x: number; y: number } {
  const p = Math.min(ring.age / FLIGHT_TIME, 1);
  return {
    x: ring.fromX + (ring.toX - ring.fromX) * p,
    y: ring.fromY + (ring.toY - ring.fromY) * p - Math.sin(p * Math.PI) * 120,
  };
}

/** Advances the game by `dt` seconds. */
export function step(state: RingTossState, dt: number): void {
  state.time += dt;

  const flying: Ring[] = [];
  for (const ring of state.flying) {
    ring.age += dt;
    if (ring.age < FLIGHT_TIME) {
      flying.push(ring);
      continue;
    }
    const bottle = bottleAt(state.bottles, ring.toX, ring.toY);
    if (bottle) state.score += bottle.points;
    state.landings.push({ x: ring.toX, y: ring.toY, bottle, age: 0 });
  }
  state.flying = flying;

  for (const landing of state.landings) landing.age += dt;
  // Rings on a bottle stay for the round; misses fade away.
  state.landings = state.landings.filter((l) => l.bottle || l.age < 0.6);

  if (state.rings === 0 && state.flying.length === 0) state.phase = 'over';
}

function drawRing(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, 16 * scale, 6 * scale, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function draw(ctx: CanvasRenderingContext2D, state: RingTossState, aim: { x: number; y: number }) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  // A shelf under each row of bottles.
  for (const row of ROWS) {
    ctx.fillStyle = colors.wood;
    ctx.fillRect(80, row.y + 50 * row.scale, WIDTH - 160, 8 * row.scale);
  }

  ctx.lineWidth = 3;
  for (const bottle of state.bottles) {
    const s = bottle.scale;
    ctx.fillStyle = colors.water;
    ctx.fillRect(bottle.x - 4 * s, bottle.y, 8 * s, 18 * s);
    ctx.beginPath();
    ctx.roundRect(bottle.x - 14 * s, bottle.y + 16 * s, 28 * s, 34 * s, 6 * s);
    ctx.fill();
    ctx.fillStyle = colors.surface;
    ctx.font = canvasFont('small', 'bold');
    ctx.textAlign = 'center';
    ctx.fillText(String(bottle.points), bottle.x, bottle.y + 40 * s);
  }

  ctx.strokeStyle = colors.accent;
  for (const landing of state.landings) {
    if (landing.bottle) {
      drawRing(ctx, landing.x, landing.bottle.y + 6 * landing.bottle.scale, landing.bottle.scale);
    } else {
      ctx.globalAlpha = 1 - landing.age / 0.6;
      drawRing(ctx, landing.x, landing.y, 1);
    }
  }
  ctx.globalAlpha = 1;

  for (const ring of state.flying) {
    const at = ringPosition(ring);
    drawRing(ctx, at.x, at.y, 1);
  }

  // Where a ring thrown now would land.
  if (state.phase === 'playing') {
    const target = landingPoint(state, aim.x, aim.y);
    ctx.strokeStyle = colors.danger;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(target.x, target.y, 8, 0, Math.PI * 2);
    ctx.moveTo(target.x - 14, target.y);
    ctx.lineTo(target.x + 14, target.y);
    ctx.moveTo(target.x, target.y - 14);
    ctx.lineTo(target.x, target.y + 14);
    ctx.stroke();
  }

  // The thrower's stack of rings.
  ctx.strokeStyle = colors.accent;
  ctx.lineWidth = 3;
  for (let i = 0; i < state.rings; i++) drawRing(ctx, THROWER.x, THROWER.y - i * 3, 1);

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Rings ${state.rings}/${RINGS_PER_ROUND}`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Out of rings! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const ringToss: CarnivalGame = {
  id: 'ring-toss',
  name: 'Ring Toss',
  description: 'Land your rings on the bottle necks. Bottles further back score more.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;
    const aim = { x: WIDTH / 2, y: HEIGHT / 2 };

    const toCanvas = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
      };
    };
    const onMove = (event: PointerEvent) => Object.assign(aim, toCanvas(event));
    const onDown = (event: PointerEvent) => {
      Object.assign(aim, toCanvas(event));
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
      } else {
        throwRing(state, aim.x, aim.y);
      }
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(ringToss.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state, aim);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default ringToss;
