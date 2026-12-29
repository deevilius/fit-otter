import { describe, expect, it } from 'vitest';
import { BONE, direction, FLOOR, jointsOf, MOVES, placed, poseAt, shape, type Point } from '../src/lib/figure';

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const STEPS = Array.from({ length: 21 }, (_, i) => i / 20);

describe.each(Object.entries(MOVES))('Figur bei %s', (_id, move) => {
  const frames = STEPS.map((t) => jointsOf(poseAt(move.poses, t), move.toe));

  it('behält in jeder Stellung gleich lange Arme und Beine', () => {
    for (const j of frames) {
      expect(distance(j.shoulder, j.elbow)).toBeCloseTo(BONE.upperArm, 3);
      expect(distance(j.elbow, j.hand)).toBeCloseTo(BONE.forearm, 3);
      expect(distance(j.hip, j.knee)).toBeCloseTo(BONE.thigh, 3);
      expect(distance(j.knee, j.foot)).toBeCloseTo(BONE.shank, 3);
    }
  });

  it('bleibt über dem Boden und im Bild', () => {
    for (const p of frames.flatMap((j) => Object.values(j))) {
      expect(p.y).toBeLessThanOrEqual(FLOOR);
      expect(p.y).toBeGreaterThan(10);
      expect(p.x).toBeGreaterThan(10);
      expect(p.x).toBeLessThan(230);
    }
  });

  it('bewegt sich ohne Sprünge', () => {
    frames.slice(1).forEach((j, i) => {
      expect(distance(j.elbow, frames[i].elbow)).toBeLessThan(12);
      expect(distance(j.knee, frames[i].knee)).toBeLessThan(12);
    });
  });
});

describe('Körperteile', () => {
  const part = shape('M0 0L5 10Z');

  it('zeichnet einen hängenden Körperteil unverändert, vorn ist rechts', () => {
    expect(placed(part, { x: 100, y: 50 }, { x: 0, y: 1 })).toBe('M100.00 50.00 L105.00 60.00 Z');
  });

  it('dreht die Vorderseite nach oben, wenn der Körperteil nach vorn zeigt', () => {
    expect(placed(part, { x: 100, y: 50 }, direction({ x: 0, y: 0 }, { x: 7, y: 0 }, 0))).toBe('M100.00 50.00 L110.00 45.00 Z');
  });

  it('zeigt mit den Zehen nach vorn und der Sohle nach unten', () => {
    const down = direction({ x: 0, y: 0 }, { x: 15, y: 0 }, 90);
    expect(down.x).toBeCloseTo(0);
    expect(down.y).toBeCloseTo(1);
  });
});

describe('Haltung', () => {
  const at = (id: keyof typeof MOVES, t: number) => jointsOf(poseAt(MOVES[id].poses, t), MOVES[id].toe);

  it('hält den Körper beim Wand-Liegestütz gerade, die Hände bleiben an der Wand', () => {
    for (const t of STEPS) {
      const j = at('wall_push_up', t);
      const line = Math.atan2(j.shoulder.x - j.foot.x, j.foot.y - j.shoulder.y);
      const thigh = Math.atan2(j.hip.x - j.foot.x, j.foot.y - j.hip.y);
      expect(Math.abs(line - thigh)).toBeLessThan(0.03);
      // Abstand des Knies von der Linie zwischen Hüfte und Fuß: Das Bein darf nicht sichtbar einknicken.
      const off = Math.abs((j.foot.x - j.hip.x) * (j.knee.y - j.hip.y) - (j.foot.y - j.hip.y) * (j.knee.x - j.hip.x)) / distance(j.hip, j.foot);
      expect(off).toBeLessThan(1.2);
      expect(j.hand).toEqual(at('wall_push_up', 0).hand);
    }
  });

  it('hält in der Kniebeuge die Füße fest und den Oberkörper über dem Fuß', () => {
    const low = at('bw_squat', 1);
    expect(low.foot).toEqual(at('bw_squat', 0).foot);
    expect(low.hip.x).toBeLessThan(low.foot.x);
    expect(low.shoulder.x).toBeGreaterThan(low.foot.x - 5);
    expect(low.shoulder.x).toBeLessThan(low.toe.x);
  });

  it('zieht den Ellenbogen beim Rudern hinter den Rumpf', () => {
    const pulled = at('seated_row', 1);
    expect(pulled.elbow.x).toBeLessThan(pulled.shoulder.x);
  });
});
