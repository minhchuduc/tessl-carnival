import { describe, expect, it } from 'vitest';
import {
  FLIGHT_TIME,
  NECK_RADIUS,
  RINGS_PER_ROUND,
  THROWER,
  bottleAt,
  createState,
  landingPoint,
  ringPosition,
  step,
  throwRing,
  wobble,
  type Ring,
} from './game';

/** A ring about to land at (x, y). */
function landingRing(x: number, y: number): Ring {
  return { fromX: THROWER.x, fromY: THROWER.y, toX: x, toY: y, age: FLIGHT_TIME };
}

describe('ring toss', () => {
  it('starts with a full stack of rings, a grid of bottles and no score', () => {
    const state = createState();
    expect(state.rings).toBe(RINGS_PER_ROUND);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.bottles).toHaveLength(15);
  });

  it('scores bottles further back higher than bottles in front', () => {
    const { bottles } = createState();
    const back = bottles.reduce((a, b) => (b.y < a.y ? b : a));
    const front = bottles.reduce((a, b) => (b.y > a.y ? b : a));
    expect(back.points).toBe(30);
    expect(front.points).toBe(10);
  });

  it('uses one ring per throw', () => {
    const state = createState();
    expect(throwRing(state, 400, 200)).toBe(true);
    expect(state.rings).toBe(RINGS_PER_ROUND - 1);
    expect(state.flying).toHaveLength(1);
  });

  it('cannot throw once the rings run out', () => {
    const state = createState();
    state.rings = 0;
    expect(throwRing(state, 400, 200)).toBe(false);
    expect(state.flying).toHaveLength(0);
  });

  it('throws towards the aim, drifted by the wobble', () => {
    const state = createState();
    state.time = 1.3;
    throwRing(state, 400, 200);
    const drift = wobble(1.3);
    expect(state.flying[0].toX).toBeCloseTo(400 + drift.x);
    expect(state.flying[0].toY).toBeCloseTo(200 + drift.y);
    expect(landingPoint(state, 400, 200)).toEqual({ x: 400 + drift.x, y: 200 + drift.y });
  });

  it('keeps the wobble within its range', () => {
    for (let t = 0; t < 10; t += 0.1) {
      const drift = wobble(t);
      expect(Math.abs(drift.x)).toBeLessThanOrEqual(24);
      expect(Math.abs(drift.y)).toBeLessThanOrEqual(24);
    }
  });

  it('scores a ring that lands on a bottle neck', () => {
    const state = createState();
    const bottle = state.bottles[0];
    state.flying = [landingRing(bottle.x + 2, bottle.y - 2)];
    step(state, 0);
    expect(state.score).toBe(bottle.points);
    expect(state.flying).toHaveLength(0);
    expect(state.landings[0].bottle).toBe(bottle);
  });

  it('scores nothing for a ring that misses every bottle', () => {
    const state = createState();
    state.flying = [landingRing(20, 450)];
    step(state, 0);
    expect(state.score).toBe(0);
    expect(state.landings[0].bottle).toBeUndefined();
  });

  it('keeps rings on bottles and clears misses after a moment', () => {
    const state = createState();
    const bottle = state.bottles[0];
    state.flying = [landingRing(bottle.x, bottle.y), landingRing(20, 450)];
    step(state, 0);
    step(state, 1);
    expect(state.landings).toHaveLength(1);
    expect(state.landings[0].bottle).toBe(bottle);
  });

  it('detects a ringer only close to the neck', () => {
    const { bottles } = createState();
    const front = bottles[bottles.length - 1];
    expect(bottleAt(bottles, front.x + NECK_RADIUS - 1, front.y)).toBe(front);
    expect(bottleAt(bottles, front.x + NECK_RADIUS + 1, front.y)).toBeUndefined();
  });

  it('keeps a ring in the air until its flight time is up', () => {
    const state = createState();
    throwRing(state, 400, 200);
    step(state, FLIGHT_TIME / 2);
    expect(state.flying).toHaveLength(1);
    expect(ringPosition(state.flying[0]).y).toBeLessThan(THROWER.y);
    step(state, FLIGHT_TIME);
    expect(state.flying).toHaveLength(0);
  });

  it('ends the round when the rings run out and the last ring has landed', () => {
    const state = createState();
    state.rings = 1;
    throwRing(state, 400, 200);
    step(state, FLIGHT_TIME / 2);
    expect(state.phase).toBe('playing');
    step(state, FLIGHT_TIME);
    expect(state.phase).toBe('over');
  });

  it('cannot throw after the round is over', () => {
    const state = createState();
    state.phase = 'over';
    expect(throwRing(state, 400, 200)).toBe(false);
  });
});
