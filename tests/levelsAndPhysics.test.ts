import { describe, expect, it } from 'vitest';
import { ALL_LEVELS, getLevelById } from '../src/levels/allLevels';
import { FIXED_TIMESTEP, PhysicsWorld } from '../src/physics/PhysicsWorld';
import {
  degToRad,
  toScreenAngle,
  toScreenPos,
  toWorldPos,
  toWorldRot,
} from '../src/physics/coords';

function stepSeconds(world: PhysicsWorld, seconds: number) {
  const ticks = Math.round(seconds / FIXED_TIMESTEP);
  let last = world.step(0);
  for (let i = 0; i < ticks; i++) {
    last = world.step(FIXED_TIMESTEP);
    if (last.status !== 'playing') break;
  }
  return last;
}

describe('Coordinate conversions', () => {
  it('round-trips screen <-> Box2D world coordinates and rotations', () => {
    const w = toWorldPos(640, 360);
    const s = toScreenPos(w);
    expect(s.x).toBeCloseTo(640, 5);
    expect(s.y).toBeCloseTo(360, 5);

    const rot = toWorldRot(degToRad(32));
    const angDeg = (toScreenAngle(rot) * 180) / Math.PI;
    expect(angDeg).toBeCloseTo(32, 5);
  });
});

describe('All 25 levels structural & stability sanity', () => {
  it('contains 25 unique levels across 5 chapters', () => {
    expect(ALL_LEVELS).toHaveLength(25);
    const ids = new Set(ALL_LEVELS.map((l) => l.id));
    expect(ids.size).toBe(25);
  });

  for (const level of ALL_LEVELS) {
    it(`Level ${level.number} (${level.title}) steps cleanly with finite transforms`, () => {
      const world = new PhysicsWorld(level);
      const res = stepSeconds(world, 1.0);
      const snaps = world.getBodySnapshots();
      expect(snaps.length).toBeGreaterThan(0);
      for (const b of snaps) {
        expect(Number.isFinite(b.x)).toBe(true);
        expect(Number.isFinite(b.y)).toBe(true);
        expect(Number.isFinite(b.angle)).toBe(true);
      }
      expect(['playing', 'won', 'lost']).toContain(res.status);
      world.destroy();
    });
  }
});

describe('Box2D v3 mechanics & level solvability simulations', () => {
  it('Level 1 (Friction Slide): low friction slides to target, high friction brakes to win', () => {
    const world = new PhysicsWorld(getLevelById('level-1')!);
    world.setControllableFriction(0);
    for (let i = 0; i < 900; i++) {
      world.step(FIXED_TIMESTEP);
      const pos = world.getActorPosition('good-box')!;
      if (pos.x >= 1030) {
        world.setControllableFriction(1.1);
      }
      if (world.getStatus() === 'won') break;
    }
    expect(world.getStatus()).toBe('won');
    world.destroy();
  });

  it('Level 2 (Valley Momentum): zero friction coasts up opposite ramp, high friction wins', () => {
    const world = new PhysicsWorld(getLevelById('level-2')!);
    world.setControllableFriction(0);
    for (let i = 0; i < 800; i++) {
      world.step(FIXED_TIMESTEP);
      const pos = world.getActorPosition('good-box')!;
      if (pos.x >= 1015) {
        world.setControllableFriction(1.2);
      }
      if (world.getStatus() === 'won') break;
    }
    expect(world.getStatus()).toBe('won');
    world.destroy();
  });

  it('Level 3 (Mind the Gap): zero friction clears chasm and stops on target', () => {
    const world = new PhysicsWorld(getLevelById('level-3')!);
    world.setControllableFriction(0);
    for (let i = 0; i < 800; i++) {
      world.step(FIXED_TIMESTEP);
      const pos = world.getActorPosition('good-box')!;
      if (pos.x >= 1030) {
        world.setControllableFriction(1.1);
      }
      if (world.getStatus() === 'won') break;
    }
    expect(world.getStatus()).toBe('won');
    world.destroy();
  });

  it('Level 4 (Gravity Shift): flipping gravity clears central wall and lands on target', () => {
    const world = new PhysicsWorld(getLevelById('level-4')!);
    world.setGravity(6, -8);
    for (let i = 0; i < 800; i++) {
      world.step(FIXED_TIMESTEP);
      const pos = world.getActorPosition('good-box')!;
      if (pos.x > 740) {
        world.setGravity(4, 10);
      }
      if (pos.x >= 1060 && pos.y > 430) {
        world.setGravity(0, 10);
        world.setControllableFriction(1.2);
      }
      if (world.getStatus() === 'won') break;
    }
    expect(world.getStatus()).toBe('won');
    world.destroy();
  });

  it('Level 7 (Torque Ascent): torque + high friction climbs 32-degree slope to target', () => {
    const world = new PhysicsWorld(getLevelById('level-7')!);
    world.setControllableFriction(1.2);
    for (let i = 0; i < 900; i++) {
      const pos = world.getActorPosition('good-ball')!;
      if (pos.x < 1070) {
        world.applyControllableTorque(55);
        world.setGravity(2.5, 10);
      } else {
        world.setGravity(0, 10);
      }
      world.step(FIXED_TIMESTEP);
      if (world.getStatus() === 'won') break;
    }
    expect(world.getStatus()).toBe('won');
    world.destroy();
  });

  it('Level 8 (Bad Box Stop): raising friction immediately stops Bad Box before DANGER', () => {
    const world = new PhysicsWorld(getLevelById('level-8')!);
    world.setControllableFriction(1.4);
    const res = stepSeconds(world, 6);
    expect(res.status).toBe('won');
    world.destroy();
  });

  it('Level 13 (Piston Lift): motorized Prismatic joint lifts Good Box to upper deck and wins', () => {
    const world = new PhysicsWorld(getLevelById('level-13')!);
    world.setControllableFriction(0.15);
    world.setGravity(6, 10);
    let lifted = false;
    for (let i = 0; i < 900; i++) {
      const pos = world.getActorPosition('good-box')!;
      if (!lifted && pos.x >= 605 && pos.x <= 705) {
        world.setControllableFriction(1.0);
        world.setGravity(0, 10);
        world.triggerTag('piston-lift');
        lifted = true;
      }
      if (lifted && pos.y < 275) {
        world.setControllableFriction(0.15);
        world.setGravity(6, 10);
      }
      if (lifted && pos.x >= 1060) {
        world.setGravity(0, 10);
        world.setControllableFriction(1.2);
      }
      world.step(FIXED_TIMESTEP);
      if (world.getStatus() === 'won') break;
    }
    expect(world.getStatus()).toBe('won');
    world.destroy();
  });

  it('Level 16 (Half-Pipe Chain Bowl): Capsule stays on Chain bowl without falling through', () => {
    const world = new PhysicsWorld(getLevelById('level-16')!);
    world.setControllableFriction(0);
    stepSeconds(world, 4.0);
    const pos = world.getActorPosition('good-capsule')!;
    expect(pos.y).toBeLessThan(600);
    expect(world.getStatus()).not.toBe('lost');
    world.destroy();
  });

  it('Level 17 (Anti-Gravity Shaft): Anti-G sensor flips gravityScale & pierces One-Way floor to win', () => {
    const world = new PhysicsWorld(getLevelById('level-17')!);
    world.setControllableFriction(0.1);
    world.setGravity(5, 10);
    for (let i = 0; i < 900; i++) {
      const pos = world.getActorPosition('good-ball')!;
      if (pos.x >= 520 && pos.x <= 610 && pos.y > 190) {
        world.setGravity(0.5, 10);
      } else if (pos.y < 190 && pos.x < 1070) {
        world.setGravity(6, 10);
      } else if (pos.x >= 1080) {
        world.setGravity(0, 10);
        world.setControllableFriction(1.1);
      }
      world.step(FIXED_TIMESTEP);
      if (world.getStatus() === 'won') break;
    }
    if (world.getStatus() !== 'won') console.log('L17', world.getActorPosition('good-ball'), world.getActorVelocity('good-ball'));
    expect(world.getStatus()).toBe('won');
    world.destroy();
  });

  it('Level 18 (Laser Drawbridge): Decoy Ball breaks Raycast beam, opening motorized gate for Good Box', () => {
    const world = new PhysicsWorld(getLevelById('level-18')!);
    world.setGravity(5, 10);
    world.setControllableFriction(0.1);
    let gateTriggered = false;
    for (let i = 0; i < 900; i++) {
      world.step(FIXED_TIMESTEP);
      if (world.getLasers()[0].triggered) gateTriggered = true;
      const pos = world.getActorPosition('good-box')!;
      if (pos.x >= 1060) {
        world.setGravity(0, 10);
        world.setControllableFriction(1.2);
      }
      if (world.getStatus() === 'won') break;
    }
    if (!gateTriggered || world.getStatus() !== 'won') console.log('L18', world.getActorPosition('decoy-ball'), world.getActorPosition('good-box'), world.getLasers()[0]);
    expect(gateTriggered).toBe(true);
    expect(world.getStatus()).toBe('won');
    world.destroy();
  });

  it('Level 21 (Glass Vault): High-speed impact triggers hitEvents and shatters both glass panes', () => {
    const world = new PhysicsWorld(getLevelById('level-21')!);
    // Keep default friction so the ball rolls with grip; lateral gravity provides the speed.
    world.setGravity(12, 10);
    let shatters = 0;
    for (let i = 0; i < 900; i++) {
      const pos = world.getActorPosition('good-ball')!;
      if (pos.x >= 960) {
        world.setGravity(0, 10);
        world.setControllableFriction(1.4);
        world.setControllableRestitution(0);
      }
      const res = world.step(FIXED_TIMESTEP);
      shatters += res.shatters.length;
      if (world.getStatus() === 'won') break;
    }
    expect(shatters).toBe(2);
    expect(world.getStatus()).toBe('won');
    world.destroy();
  });

  it('Level 22 (Shockwave Quarry): Bomb blast clears crates while steel wall shields Good Ball', () => {
    const world = new PhysicsWorld(getLevelById('level-22')!);
    const blasts = world.detonateAllBombs();
    expect(blasts).toHaveLength(1);
    world.setControllableFriction(0.1);
    world.setGravity(6, 10);
    stepSeconds(world, 2.5);
    const crate1 = world.getActorPosition('crate-1')!;
    expect(crate1.x).toBeGreaterThan(720);
    world.destroy();
  });

  it('Level 23 (Bullet CCD): Bullet capsule collides cleanly with 14px steel baffle without tunneling', () => {
    const world = new PhysicsWorld(getLevelById('level-23')!);
    stepSeconds(world, 0.6);
    const pos = world.getActorPosition('bullet-capsule')!;
    // First baffle is at x=430, y=75..325; capsule starts at (110, 230) moving +24 m/s -> should bounce left of 430!
    expect(pos.x).toBeLessThan(430);
    world.destroy();
  });
});

describe('Regression: player controls & level design', () => {
  it('Level 1: lowering Friction after the box has landed and settled still makes it slide', () => {
    const world = new PhysicsWorld(getLevelById('level-1')!);
    stepSeconds(world, 3); // box lands and comes to rest (and may fall asleep)
    const before = world.getActorPosition('good-box')!;
    world.setControllableFriction(0);
    stepSeconds(world, 2);
    const after = world.getActorPosition('good-box')!;
    expect(after.x - before.x).toBeGreaterThan(40);
    world.destroy();
  });

  it('Level 3: raising Friction while sliding on the flat target pad brakes the box', () => {
    const world = new PhysicsWorld(getLevelById('level-3')!);
    world.setControllableFriction(0);
    let braked = false;
    for (let i = 0; i < 900; i++) {
      world.step(FIXED_TIMESTEP);
      const pos = world.getActorPosition('good-box')!;
      // Only brake once the box is already sliding on the pad (an existing contact).
      if (!braked && pos.x >= 1040 && pos.y > 500) {
        world.setControllableFriction(1.1);
        braked = true;
      }
      if (world.getStatus() !== 'playing') break;
    }
    expect(braked).toBe(true);
    expect(world.getStatus()).toBe('won');
    world.destroy();
  });

  it('Level 14: Reverse Blades is required (friction alone loses)', () => {
    const passive = new PhysicsWorld(getLevelById('level-14')!);
    passive.setControllableFriction(1.5);
    expect(stepSeconds(passive, 15).status).not.toBe('won');
    passive.destroy();

    const world = new PhysicsWorld(getLevelById('level-14')!);
    world.triggerTag('blades');
    world.setControllableFriction(1.5);
    expect(stepSeconds(world, 15).status).toBe('won');
    world.destroy();
  });

  for (const level of ALL_LEVELS) {
    it(`Level ${level.number} (${level.title}) cannot be won without any player input`, () => {
      const world = new PhysicsWorld(level);
      const res = stepSeconds(world, 30);
      expect(res.status).not.toBe('won');
      world.destroy();
    });
  }
});
