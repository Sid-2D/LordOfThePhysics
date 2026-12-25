import {
  b2AABB,
  b2BodyId,
  b2DestroyWorld,
  b2QueryFilter,
  b2RayResult,
  b2ShapeId,
  b2Shape_IsSensor,
  b2Shape_IsValid,
  b2Shape_RayCast,
  b2Vec2,
  b2World_OverlapAABB,
  b2WorldId,
} from 'phaser-box2d';
import { b2GetWorld, b2World } from 'phaser-box2d/world';

/**
 * Safely destroys a Box2D v3 world and resets its slot in phaser-box2d's global
 * b2_worlds array (working around an upstream bug in b2DestroyWorld where
 * world = new b2World() mutates only the local variable instead of b2_worlds[idx]).
 */
export function destroyBox2DWorldSafe(worldId: b2WorldId): void {
  if (!worldId || worldId.index1 <= 0) return;
  const idx = worldId.index1 - 1;
  const rawWorld = b2GetWorld(idx);
  const prevRevision = rawWorld?.revision ?? 0;
  b2DestroyWorld(worldId);
  if (rawWorld) {
    Object.assign(rawWorld, new b2World());
    rawWorld.inUse = false;
    rawWorld.worldId = -1;
    rawWorld.revision = prevRevision + 1;
  }
}

/**
 * Casts a ray and returns the closest non-sensor hit by querying candidate shapes
 * via b2World_OverlapAABB + b2Shape_RayCast (working around two upstream bugs in
 * phaser-box2d: b2World_CastRayClosest missing filter, and b2RayCastShape mutating
 * the shared ray input in place).
 */
export function castRayClosestSafe(
  worldId: b2WorldId,
  origin: b2Vec2,
  translation: b2Vec2,
  filter: b2QueryFilter,
): b2RayResult {
  const result = new b2RayResult();
  result.fraction = 1.0;

  const endX = origin.x + translation.x;
  const endY = origin.y + translation.y;
  const pad = 0.05;
  const aabb = new b2AABB(
    Math.min(origin.x, endX) - pad,
    Math.min(origin.y, endY) - pad,
    Math.max(origin.x, endX) + pad,
    Math.max(origin.y, endY) + pad,
  );

  const candidates: b2ShapeId[] = [];
  b2World_OverlapAABB(
    worldId,
    aabb,
    filter,
    (shapeId: b2ShapeId) => {
      if (b2Shape_IsValid(shapeId) && !b2Shape_IsSensor(shapeId)) {
        candidates.push(shapeId);
      }
      return true;
    },
    null,
  );

  for (const shapeId of candidates) {
    const out = b2Shape_RayCast(shapeId, origin, translation);
    if (out.hit && (!result.hit || out.fraction < result.fraction)) {
      result.shapeId = shapeId;
      result.point = out.point;
      result.normal = out.normal;
      result.fraction = out.fraction;
      result.hit = true;
    }
  }

  return result;
}

const B2_NULL_INDEX = -1;
const B2_AWAKE_SET = 2;

interface RawContactSim {
  friction: number;
  restitution: number;
}

interface RawContact {
  shapeIdA: number;
  shapeIdB: number;
  setIndex: number;
  colorIndex: number;
  localIndex: number;
  edges: Array<{ nextKey: number }>;
}

interface RawWorldInternals {
  bodyArray: Array<{ headContactKey: number } | null>;
  contactArray: Array<RawContact | null>;
  shapeArray: Array<{ friction: number; restitution: number } | null>;
  constraintGraph: { colors: Array<{ contacts: { data: RawContactSim[] } }> };
  solverSetArray: Array<{ contacts: { data: RawContactSim[] } }>;
}

function getContactSim(world: RawWorldInternals, contact: RawContact): RawContactSim | undefined {
  if (contact.setIndex === B2_AWAKE_SET && contact.colorIndex !== B2_NULL_INDEX) {
    return world.constraintGraph.colors[contact.colorIndex]?.contacts.data[contact.localIndex];
  }
  return world.solverSetArray[contact.setIndex]?.contacts.data[contact.localIndex];
}

/**
 * Re-mixes friction & restitution for every existing contact on a body.
 *
 * phaser-box2d 1.1.0 only mixes these material values when a contact is created
 * (b2CreateContact), so b2Shape_SetFriction / b2Shape_SetRestitution have no effect
 * on a body that is already resting or sliding on a surface. Upstream Box2D v3.1
 * re-mixes them every update; this applies the same mixing rules on demand
 * (friction = sqrt(a*b), restitution = max(a, b)).
 */
export function refreshBodyContactMaterials(worldId: b2WorldId, bodyId: b2BodyId): void {
  if (!worldId || worldId.index1 <= 0 || !bodyId || bodyId.index1 <= 0) return;
  const world = b2GetWorld(worldId.index1 - 1) as unknown as RawWorldInternals;
  const body = world?.bodyArray?.[bodyId.index1 - 1];
  if (!body) return;

  let contactKey = body.headContactKey;
  let guard = 0;
  while (contactKey !== B2_NULL_INDEX && guard++ < 10000) {
    const contact = world.contactArray[contactKey >> 1];
    if (!contact) break;
    const edgeIndex = contactKey & 1;
    const shapeA = world.shapeArray[contact.shapeIdA];
    const shapeB = world.shapeArray[contact.shapeIdB];
    const sim = getContactSim(world, contact);
    if (sim && shapeA && shapeB) {
      sim.friction = Math.sqrt(shapeA.friction * shapeB.friction);
      sim.restitution = Math.max(shapeA.restitution, shapeB.restitution);
    }
    contactKey = contact.edges[edgeIndex].nextKey;
  }
}
