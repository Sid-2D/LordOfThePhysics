import {
  b2Body_SetAwake,
  B2_ID_EQUALS,
  b2AABB,
  b2Body_ApplyForceToCenter,
  b2Body_ApplyLinearImpulse,
  b2Body_ApplyLinearImpulseToCenter,
  b2Body_ApplyTorque,
  b2Body_GetAngularVelocity,
  b2Body_GetLinearVelocity,
  b2Body_GetPosition,
  b2Body_GetRotation,
  b2Body_GetTransform,
  b2Body_GetWorldPoint,
  b2Body_IsValid,
  b2Body_SetAngularVelocity,
  b2Body_SetGravityScale,
  b2Body_SetLinearDamping,
  b2Body_SetLinearVelocity,
  b2Body_SetTransform,
  b2BodyType,
  b2Capsule,
  b2Circle,
  b2CreateBody,
  b2CreateCapsuleShape,
  b2CreateChain,
  b2CreateCircleShape,
  b2CreateDistanceJoint,
  b2CreateMouseJoint,
  b2CreatePolygonShape,
  b2CreatePrismaticJoint,
  b2CreateRevoluteJoint,
  b2CreateWeldJoint,
  b2CreateWheelJoint,
  b2CreateWorld,
  b2CreateWorldArray,
  b2DefaultBodyDef,
  b2DefaultChainDef,
  b2DefaultDistanceJointDef,
  b2DefaultMouseJointDef,
  b2DefaultPrismaticJointDef,
  b2DefaultQueryFilter,
  b2DefaultRevoluteJointDef,
  b2DefaultShapeDef,
  b2DefaultWeldJointDef,
  b2DefaultWheelJointDef,
  b2DefaultWorldDef,
  b2DestroyBody,
  b2DestroyJoint,
  b2Joint_IsValid,
  b2JointId,
  b2MakeBox,
  b2MakeRoundedBox,
  b2MouseJoint_SetTarget,
  b2PrismaticJoint_EnableMotor,
  b2PrismaticJoint_SetMotorSpeed,
  b2RevoluteJoint_EnableMotor,
  b2RevoluteJoint_SetMotorSpeed,
  b2Shape_GetBody,
  b2Shape_GetFriction,
  b2Shape_GetRestitution,
  b2Shape_IsValid,
  b2Shape_SetFriction,
  b2Shape_SetRestitution,
  b2Vec2,
  b2WheelJoint_SetMotorSpeed,
  b2World_GetContactEvents,
  b2World_GetGravity,
  b2World_GetSensorEvents,
  b2World_OverlapAABB,
  b2World_SetGravity,
  b2World_SetHitEventThreshold,
  b2World_SetPreSolveCallback,
  b2World_SetRestitutionThreshold,
  b2World_Step,
  b2WorldId,
  b2BodyId,
  b2ShapeId,
} from 'phaser-box2d';
import { castRayClosestSafe, destroyBox2DWorldSafe, refreshBodyContactMaterials } from './worldSafe';
import {
  ActorKind,
  ActorRole,
  ActorSpec,
  BombSpec,
  BreakableSpec,
  HingeSpec,
  LaserSpec,
  LevelDefinition,
  PistonSpec,
  PlatformSpec,
  SensorZoneSpec,
  SpringBridgeSpec,
  WheelCartSpec,
} from '../levels/types';
import {
  GAME_HEIGHT,
  GAME_WIDTH,
  degToRad,
  toScreenAngle,
  toScreenPos,
  toScreenVec,
  toWorldPos,
  toWorldRot,
  toWorldSize,
  toWorldVec,
} from './coords';

export const FIXED_TIMESTEP = 1 / 60;
export const SUB_STEP_COUNT = 4;

const CATEGORY_WORLD = 0x0001;
const CATEGORY_DECOR = 0x0002;
const CATEGORY_ACTOR = 0x0004;

export interface BodySnapshot {
  id: string;
  bodyId: b2BodyId;
  x: number;
  y: number;
  angle: number;
  vx: number;
  vy: number;
  angularVelocity: number;
  mass: number;
  kind:
    | ActorKind
    | 'banner'
    | 'screw'
    | 'hinge'
    | 'piston'
    | 'bridgePlank'
    | 'cartChassis'
    | 'cartWheel'
    | 'breakable'
    | 'shard';
  role: ActorRole;
  width: number;
  height: number;
  radius: number;
  style?: string;
  material?: 'glass' | 'crate';
  controllable: boolean;
  gravityScale: number;
}

export interface LaserState {
  spec: LaserSpec;
  hitX: number;
  hitY: number;
  broken: boolean;
  triggered: boolean;
}

export interface BombState {
  spec: BombSpec;
  detonated: boolean;
  detonatedAtSec: number;
}

export interface StepImpactEvent {
  x: number;
  y: number;
  speed: number;
  isBouncy: boolean;
}

export interface StepExplosionEvent {
  x: number;
  y: number;
  radiusPx: number;
}

export interface PhysicsTelemetry {
  primarySpeed: number;
  primaryAngularVel: number;
  gravityX: number;
  gravityY: number;
  friction: number;
  restitution: number;
  damping: number;
  gravityScale: number;
  elapsedSec: number;
  settleProgress: number;
}

export interface StepResult {
  status: 'playing' | 'won' | 'lost';
  failReason: string;
  impacts: StepImpactEvent[];
  shatters: Array<{ x: number; y: number; material: 'glass' | 'crate' }>;
  explosions: StepExplosionEvent[];
  switches: string[];
  telemetry: PhysicsTelemetry;
}

interface InternalBodyMeta {
  id: string;
  bodyId: b2BodyId;
  shapeIds: b2ShapeId[];
  kind: BodySnapshot['kind'];
  role: ActorRole;
  width: number;
  height: number;
  radius: number;
  style?: string;
  material?: 'glass' | 'crate';
  controllable: boolean;
  baseGravityScale: number;
  activeFieldIds: Set<string>;
}

interface ConveyorContactInfo {
  speedPx: number;
  dirX: number;
  dirY: number;
  beltFriction: number;
}

interface HingeRuntime {
  spec: HingeSpec;
  jointId: b2JointId;
  bodyId: b2BodyId;
  motorOn: boolean;
  motorSpeed: number;
  triggered: boolean;
}

interface PistonRuntime {
  spec: PistonSpec;
  jointId: b2JointId;
  bodyId: b2BodyId;
  motorSpeed: number;
  triggered: boolean;
}

interface BreakableRuntime {
  spec: BreakableSpec;
  bodyId: b2BodyId;
  shapeId: b2ShapeId;
  jointId: b2JointId | null;
  broken: boolean;
}

interface ZoneRuntime {
  spec: SensorZoneSpec;
  shapeId: b2ShapeId;
  overlappingBodyKeys: Set<string>;
  triggered: boolean;
}

function shapeKey(id: b2ShapeId): string {
  return `${id.index1}:${id.revision}`;
}

function bodyKey(id: b2BodyId): string {
  return `${id.index1}:${id.revision}`;
}

export class PhysicsWorld {
  readonly worldId: b2WorldId;
  private groundBodyId: b2BodyId;
  private accumulator = 0;
  private elapsedSec = 0;
  private settleTimer = 0;
  private badEverMoved = false;
  private status: 'playing' | 'won' | 'lost' = 'playing';
  private failReason = '';
  private paused = false;

  private bodies = new Map<string, InternalBodyMeta>();
  private bodyIdToKey = new Map<string, string>();
  private shapeIdToBodyKey = new Map<string, string>();
  private oneWayShapeMeta = new Map<string, { topYWorld: number }>();
  private conveyorShapes = new Map<string, ConveyorContactInfo>();
  private activeConveyorTouches = new Map<string, Set<string>>(); // bodyMapKey -> Set<conveyorShapeKey>

  private zones = new Map<string, ZoneRuntime>();
  private sensorShapeToZoneId = new Map<string, string>();

  private hinges: HingeRuntime[] = [];
  private pistons: PistonRuntime[] = [];
  private wheelJoints: Array<{ jointId: b2JointId; role: ActorRole; controllable: boolean }> = [];
  private breakables: BreakableRuntime[] = [];
  private lasers: LaserState[] = [];
  private bombs: BombState[] = [];
  private springLinks: Array<{ bodyA: b2BodyId; bodyB: b2BodyId; anchorA: b2Vec2; anchorB: b2Vec2 }> = [];
  private timedEventsDone = new Set<string>();
  private timedEventsActive = new Map<
    string,
    { remainingSec: number; afterGravity?: { x: number; y: number }; afterAngularVelocity?: number }
  >();

  // Controlled state
  private currentFriction: number;
  private currentRestitution: number;
  private currentGravityX: number;
  private currentGravityY: number;
  private currentDamping: number;
  private currentGravityScale: number;

  // Mouse drag joint
  private mouseJointId: b2JointId | null = null;

  private level: LevelDefinition;

  constructor(level: LevelDefinition) {
    this.level = level;
    b2CreateWorldArray();

    this.currentFriction = level.controls.friction?.initial ?? 0.5;
    this.currentRestitution = level.controls.restitution?.initial ?? 0.2;
    this.currentGravityX = level.controls.gravityX?.initial ?? 0;
    this.currentGravityY = level.controls.gravityY?.initial ?? 10;
    this.currentDamping = level.controls.damping?.initial ?? 0;
    this.currentGravityScale = level.controls.gravityScale?.initial ?? 1;

    const worldDef = b2DefaultWorldDef();
    worldDef.gravity = toWorldVec(this.currentGravityX, this.currentGravityY);
    worldDef.restitutionThreshold = 0.8;
    worldDef.hitEventThreshold = 1.2;
    worldDef.enableSleep = true;
    worldDef.enableContinuous = true;

    this.worldId = b2CreateWorld(worldDef);
    b2World_SetRestitutionThreshold(this.worldId, 0.8);
    b2World_SetHitEventThreshold(this.worldId, 1.2);

    // Static anchor body at world origin for joints and chains
    const groundDef = b2DefaultBodyDef();
    groundDef.type = b2BodyType.b2_staticBody;
    groundDef.position = new b2Vec2(0, 0);
    this.groundBodyId = b2CreateBody(this.worldId, groundDef);

    this.buildLevel(level);
    this.setupPreSolve();
  }

  destroy(): void {
    if (this.mouseJointId && b2Joint_IsValid(this.mouseJointId)) {
      b2DestroyJoint(this.mouseJointId);
      this.mouseJointId = null;
    }
    b2World_SetPreSolveCallback(this.worldId, null, null);
    destroyBox2DWorldSafe(this.worldId);
  }

  isPaused(): boolean {
    return this.paused;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  getStatus(): 'playing' | 'won' | 'lost' {
    return this.status;
  }

  private setupPreSolve(): void {
    if (this.oneWayShapeMeta.size === 0) return;

    b2World_SetPreSolveCallback(
      this.worldId,
      (shapeIdA, shapeIdB) => {
        const keyA = shapeKey(shapeIdA);
        const keyB = shapeKey(shapeIdB);
        const oneWayA = this.oneWayShapeMeta.get(keyA);
        const oneWayB = this.oneWayShapeMeta.get(keyB);
        if (!oneWayA && !oneWayB) return true;

        const platformMeta = oneWayA ?? oneWayB!;
        const otherShape = oneWayA ? shapeIdB : shapeIdA;
        if (!b2Shape_IsValid(otherShape)) return true;

        const otherBody = b2Shape_GetBody(otherShape);
        if (!b2Body_IsValid(otherBody)) return true;

        const vel = b2Body_GetLinearVelocity(otherBody);
        const pos = b2Body_GetPosition(otherBody);
        // Box2D Y-up: allow pass-through if moving upward or center is below platform top
        const otherInternal = this.getBodyMetaByBodyId(otherBody);
        const halfH = otherInternal
          ? toWorldSize(otherInternal.radius > 0 ? otherInternal.radius : otherInternal.height * 0.5)
          : 0.3;
        const bottomY = pos.y - halfH;
        if (vel.y > 0.35 || bottomY < platformMeta.topYWorld - 0.12) {
          return false;
        }
        return true;
      },
      null,
    );
  }

  private buildLevel(level: LevelDefinition): void {
    // 1. Enclosed boundaries
    const enc = level.enclosed ?? { left: true, right: true, ceiling: true, floor: false };
    if (enc.left) {
      this.createPlatform({ x: -12, y: GAME_HEIGHT / 2, w: 24, h: GAME_HEIGHT + 200, friction: 0.4, restitution: 0.2 });
    }
    if (enc.right) {
      this.createPlatform({
        x: GAME_WIDTH + 12,
        y: GAME_HEIGHT / 2,
        w: 24,
        h: GAME_HEIGHT + 200,
        friction: 0.4,
        restitution: 0.2,
      });
    }
    if (enc.ceiling) {
      this.createPlatform({ x: GAME_WIDTH / 2, y: -12, w: GAME_WIDTH + 48, h: 24, friction: 0.4, restitution: 0.2 });
    }
    if (enc.floor) {
      this.createPlatform({
        x: GAME_WIDTH / 2,
        y: GAME_HEIGHT + 12,
        w: GAME_WIDTH + 48,
        h: 24,
        friction: 0.6,
        restitution: 0.2,
      });
    }

    // 2. Platforms
    for (const p of level.platforms) {
      this.createPlatform(p);
    }

    // 3. Smooth Box2D v3 Chain terrain
    if (level.chains) {
      for (const ch of level.chains) {
        this.createChainTerrain(ch.points, ch.friction ?? 0.45, ch.restitution ?? 0.2, ch.closed ?? false);
      }
    }

    // 4. Iconic swinging Banner (purely decorative physics in CATEGORY_DECOR)
    this.createPendulumBanner(level.bannerX ?? 940, level.bannerY ?? 58);

    // 5. Sensor Zones
    for (const z of level.zones) {
      this.createSensorZone(z);
    }

    // 6. Hinges (Revolute Joints)
    if (level.hinges) {
      for (const h of level.hinges) {
        this.createHinge(h);
      }
    }

    // 7. Pistons (Prismatic Joints)
    if (level.pistons) {
      for (const p of level.pistons) {
        this.createPiston(p);
      }
    }

    // 8. Spring Bridges (Distance Joints)
    if (level.springBridges) {
      for (const sb of level.springBridges) {
        this.createSpringBridge(sb);
      }
    }

    // 9. Breakables (Weld Joints + Hit Events)
    if (level.breakables) {
      for (const br of level.breakables) {
        this.createBreakable(br);
      }
    }

    // 10. Wheel Carts (Wheel Joints)
    if (level.carts) {
      for (const cart of level.carts) {
        this.createWheelCart(cart);
      }
    }

    // 11. Lasers (Real-time Raycast triggers)
    if (level.lasers) {
      for (const l of level.lasers) {
        this.lasers.push({
          spec: l,
          hitX: l.x2,
          hitY: l.y2,
          broken: false,
          triggered: false,
        });
      }
    }

    // 12. Bombs
    if (level.bombs) {
      for (const b of level.bombs) {
        this.bombs.push({ spec: b, detonated: false, detonatedAtSec: -1 });
      }
    }

    // 13. Actors
    for (const actor of level.actors) {
      this.createActor(actor);
    }
  }

  private registerBodyMeta(meta: InternalBodyMeta): void {
    this.bodies.set(meta.id, meta);
    this.bodyIdToKey.set(bodyKey(meta.bodyId), meta.id);
    for (const sId of meta.shapeIds) {
      this.shapeIdToBodyKey.set(shapeKey(sId), meta.id);
    }
  }

  private getBodyMetaByBodyId(bId: b2BodyId): InternalBodyMeta | undefined {
    const id = this.bodyIdToKey.get(bodyKey(bId));
    return id ? this.bodies.get(id) : undefined;
  }

  createPlatform(p: PlatformSpec): b2ShapeId {
    const bodyDef = b2DefaultBodyDef();
    bodyDef.type = b2BodyType.b2_staticBody;
    bodyDef.position = toWorldPos(p.x, p.y);
    bodyDef.rotation = toWorldRot(degToRad(p.angleDeg ?? 0));
    const bId = b2CreateBody(this.worldId, bodyDef);

    const shapeDef = b2DefaultShapeDef();
    shapeDef.friction = p.friction ?? 0.5;
    shapeDef.restitution = p.restitution ?? 0.2;
    shapeDef.filter.categoryBits = CATEGORY_WORLD;
    shapeDef.filter.maskBits = 0xffff;
    shapeDef.enableContactEvents = true;
    shapeDef.enableHitEvents = true;
    if (p.oneWay) {
      shapeDef.enablePreSolveEvents = true;
    }

    const poly = b2MakeBox(toWorldSize(p.w * 0.5), toWorldSize(p.h * 0.5));
    const sId = b2CreatePolygonShape(bId, shapeDef, poly);

    const sKey = shapeKey(sId);
    if (p.oneWay) {
      const topYWorld = toWorldPos(p.x, p.y - p.h * 0.5).y;
      this.oneWayShapeMeta.set(sKey, { topYWorld });
    }
    if (p.conveyorSpeed && p.conveyorSpeed !== 0) {
      const rad = degToRad(p.angleDeg ?? 0);
      this.conveyorShapes.set(sKey, {
        speedPx: p.conveyorSpeed,
        dirX: Math.cos(rad),
        dirY: -Math.sin(rad), // Box2D +Y up
        beltFriction: p.friction ?? 0.9,
      });
    }
    return sId;
  }

  private createChainTerrain(
    pointsPx: Array<{ x: number; y: number }>,
    friction: number,
    restitution: number,
    closed: boolean,
  ): void {
    if (pointsPx.length < 2) return;

    // Reverse left-to-right ground profiles so Box2D b2RightPerp(p2 - p1) points UP (+Y)
    const ordered = closed ? [...pointsPx] : [...pointsPx].reverse();
    const worldPts = ordered.map((pt) => toWorldPos(pt.x, pt.y));

    if (!closed) {
      const first = worldPts[0];
      const second = worldPts[1];
      const preGhost = new b2Vec2(first.x + (first.x - second.x), first.y + (first.y - second.y));
      const last = worldPts[worldPts.length - 1];
      const prevLast = worldPts[worldPts.length - 2];
      const postGhost = new b2Vec2(last.x + (last.x - prevLast.x), last.y + (last.y - prevLast.y));
      worldPts.unshift(preGhost);
      worldPts.push(postGhost);
    }

    const chainDef = b2DefaultChainDef();
    chainDef.points = worldPts;
    chainDef.count = worldPts.length;
    chainDef.friction = friction;
    chainDef.restitution = restitution;
    chainDef.isLoop = closed;
    chainDef.filter.categoryBits = CATEGORY_WORLD;
    chainDef.filter.maskBits = 0xffff;

    b2CreateChain(this.groundBodyId, chainDef);
  }

  private createPendulumBanner(x: number, y: number): void {
    const screwDef = b2DefaultBodyDef();
    screwDef.type = b2BodyType.b2_staticBody;
    screwDef.position = toWorldPos(x, y);
    const screwId = b2CreateBody(this.worldId, screwDef);

    const screwShapeDef = b2DefaultShapeDef();
    screwShapeDef.filter.categoryBits = CATEGORY_DECOR;
    screwShapeDef.filter.maskBits = 0x0000;
    const screwCircle = new b2Circle();
    screwCircle.center = new b2Vec2(0, 0);
    screwCircle.radius = toWorldSize(9);
    const screwShape = b2CreateCircleShape(screwId, screwShapeDef, screwCircle);

    const banDef = b2DefaultBodyDef();
    banDef.type = b2BodyType.b2_dynamicBody;
    banDef.position = toWorldPos(x - 65, y);
    banDef.angularDamping = 0.35;
    const banId = b2CreateBody(this.worldId, banDef);

    const banShapeDef = b2DefaultShapeDef();
    banShapeDef.density = 1.0;
    banShapeDef.filter.categoryBits = CATEGORY_DECOR;
    banShapeDef.filter.maskBits = 0x0000;
    const banShape = b2CreatePolygonShape(banId, banShapeDef, b2MakeRoundedBox(toWorldSize(86), toWorldSize(24), toWorldSize(4)));

    const jDef = b2DefaultRevoluteJointDef();
    jDef.bodyIdA = screwId;
    jDef.bodyIdB = banId;
    jDef.localAnchorA = new b2Vec2(0, 0);
    jDef.localAnchorB = new b2Vec2(toWorldSize(68), 0);
    jDef.collideConnected = false;
    b2CreateRevoluteJoint(this.worldId, jDef);

    this.registerBodyMeta({
      id: '__screw__',
      bodyId: screwId,
      shapeIds: [screwShape],
      kind: 'screw',
      role: 'neutral',
      width: 18,
      height: 18,
      radius: 9,
      controllable: false,
      baseGravityScale: 0,
      activeFieldIds: new Set(),
    });

    this.registerBodyMeta({
      id: '__banner__',
      bodyId: banId,
      shapeIds: [banShape],
      kind: 'banner',
      role: 'neutral',
      width: 172,
      height: 48,
      radius: 0,
      controllable: false,
      baseGravityScale: 1,
      activeFieldIds: new Set(),
    });
  }

  private createSensorZone(z: SensorZoneSpec): void {
    const bodyDef = b2DefaultBodyDef();
    bodyDef.type = b2BodyType.b2_staticBody;
    bodyDef.position = toWorldPos(z.x, z.y);
    bodyDef.rotation = toWorldRot(degToRad(z.angleDeg ?? 0));
    const bId = b2CreateBody(this.worldId, bodyDef);

    const shapeDef = b2DefaultShapeDef();
    shapeDef.isSensor = true;
    shapeDef.enableSensorEvents = true;
    shapeDef.filter.categoryBits = CATEGORY_WORLD;
    shapeDef.filter.maskBits = CATEGORY_ACTOR;

    const poly = b2MakeBox(toWorldSize(z.w * 0.5), toWorldSize(z.h * 0.5));
    const sId = b2CreatePolygonShape(bId, shapeDef, poly);

    this.zones.set(z.id, {
      spec: z,
      shapeId: sId,
      overlappingBodyKeys: new Set(),
      triggered: false,
    });
    this.sensorShapeToZoneId.set(shapeKey(sId), z.id);
  }

  private createHinge(h: HingeSpec): void {
    const bDef = b2DefaultBodyDef();
    bDef.type = b2BodyType.b2_dynamicBody;
    bDef.position = toWorldPos(h.x, h.y);
    bDef.rotation = toWorldRot(degToRad(h.angleDeg ?? 0));
    const bId = b2CreateBody(this.worldId, bDef);

    const sDef = b2DefaultShapeDef();
    sDef.density = h.density ?? 1.5;
    sDef.friction = h.friction ?? 0.5;
    sDef.restitution = h.restitution ?? 0.2;
    sDef.filter.categoryBits = CATEGORY_WORLD;
    sDef.filter.maskBits = 0xffff;
    const sId = b2CreatePolygonShape(bId, sDef, b2MakeRoundedBox(toWorldSize(h.w * 0.5), toWorldSize(h.h * 0.5), toWorldSize(3)));

    const ax = h.anchorOffsetX ?? 0;
    const ay = h.anchorOffsetY ?? 0;
    const rot = toWorldRot(degToRad(h.angleDeg ?? 0));
    const localB = new b2Vec2(toWorldSize(ax), toWorldSize(-ay));
    const worldPivot = toWorldPos(h.x, h.y);
    const rotatedOffset = new b2Vec2(
      rot.c * localB.x - rot.s * localB.y,
      rot.s * localB.x + rot.c * localB.y,
    );

    const jDef = b2DefaultRevoluteJointDef();
    jDef.bodyIdA = this.groundBodyId;
    jDef.bodyIdB = bId;
    jDef.localAnchorA = new b2Vec2(worldPivot.x + rotatedOffset.x, worldPivot.y + rotatedOffset.y);
    jDef.localAnchorB = localB;
    jDef.collideConnected = false;

    if (h.enableMotor) {
      jDef.enableMotor = true;
      jDef.motorSpeed = h.motorSpeed ?? 2;
      jDef.maxMotorTorque = h.maxMotorTorque ?? 200;
    }
    if (h.enableLimit) {
      jDef.enableLimit = true;
      jDef.lowerAngle = degToRad(h.lowerAngleDeg ?? -45);
      jDef.upperAngle = degToRad(h.upperAngleDeg ?? 45);
    }
    if (h.enableSpring) {
      jDef.enableSpring = true;
      jDef.hertz = h.springHertz ?? 3;
      jDef.dampingRatio = h.springDampingRatio ?? 0.5;
    }

    const jointId = b2CreateRevoluteJoint(this.worldId, jDef);
    this.hinges.push({
      spec: h,
      jointId,
      bodyId: bId,
      motorOn: Boolean(h.enableMotor),
      motorSpeed: h.motorSpeed ?? 0,
      triggered: false,
    });

    this.registerBodyMeta({
      id: h.id,
      bodyId: bId,
      shapeIds: [sId],
      kind: 'hinge',
      role: 'neutral',
      width: h.w,
      height: h.h,
      radius: 0,
      style: h.style ?? 'plank',
      controllable: false,
      baseGravityScale: 1,
      activeFieldIds: new Set(),
    });
  }

  private createPiston(p: PistonSpec): void {
    const bDef = b2DefaultBodyDef();
    bDef.type = b2BodyType.b2_dynamicBody;
    bDef.position = toWorldPos(p.x, p.y);
    const bId = b2CreateBody(this.worldId, bDef);

    const sDef = b2DefaultShapeDef();
    sDef.density = 2.0;
    sDef.friction = p.friction ?? 0.5;
    sDef.restitution = p.restitution ?? 0.2;
    sDef.filter.categoryBits = CATEGORY_WORLD;
    sDef.filter.maskBits = 0xffff;
    const sId = b2CreatePolygonShape(bId, sDef, b2MakeBox(toWorldSize(p.w * 0.5), toWorldSize(p.h * 0.5)));

    const len = Math.hypot(p.axisX, p.axisY) || 1;
    const axis = toWorldVec(p.axisX / len, p.axisY / len);

    const jDef = b2DefaultPrismaticJointDef();
    jDef.bodyIdA = this.groundBodyId;
    jDef.bodyIdB = bId;
    jDef.localAnchorA = toWorldPos(p.x, p.y);
    jDef.localAnchorB = new b2Vec2(0, 0);
    jDef.localAxisA = axis;
    jDef.enableLimit = true;
    jDef.lowerTranslation = toWorldSize(p.lowerTranslationPx);
    jDef.upperTranslation = toWorldSize(p.upperTranslationPx);
    jDef.enableMotor = Boolean(p.enableMotor);
    jDef.motorSpeed = p.motorSpeed ?? 0;
    jDef.maxMotorForce = p.maxMotorForce ?? 350;
    jDef.enableSpring = Boolean(p.enableSpring);
    jDef.hertz = p.springHertz ?? 3;
    jDef.dampingRatio = p.springDampingRatio ?? 0.4;
    jDef.collideConnected = false;

    const jointId = b2CreatePrismaticJoint(this.worldId, jDef);
    this.pistons.push({
      spec: p,
      jointId,
      bodyId: bId,
      motorSpeed: p.motorSpeed ?? 0,
      triggered: false,
    });

    this.registerBodyMeta({
      id: p.id,
      bodyId: bId,
      shapeIds: [sId],
      kind: 'piston',
      role: 'neutral',
      width: p.w,
      height: p.h,
      radius: 0,
      controllable: false,
      baseGravityScale: 1,
      activeFieldIds: new Set(),
    });
  }

  private createSpringBridge(sb: SpringBridgeSpec): void {
    const totalDx = sb.x2 - sb.x1;
    const totalDy = sb.y2 - sb.y1;
    const segW = Math.hypot(totalDx, totalDy) / sb.segments;
    const thickness = sb.thickness ?? 14;
    const angle = Math.atan2(totalDy, totalDx);

    let prevBodyId = this.groundBodyId;
    let prevAnchor = toWorldPos(sb.x1, sb.y1);

    for (let i = 0; i < sb.segments; i++) {
      const t = (i + 0.5) / sb.segments;
      const cx = sb.x1 + totalDx * t;
      const cy = sb.y1 + totalDy * t;

      const bDef = b2DefaultBodyDef();
      bDef.type = b2BodyType.b2_dynamicBody;
      bDef.position = toWorldPos(cx, cy);
      bDef.rotation = toWorldRot(angle);
      const bId = b2CreateBody(this.worldId, bDef);

      const sDef = b2DefaultShapeDef();
      sDef.density = 1.2;
      sDef.friction = sb.friction ?? 0.5;
      sDef.restitution = sb.restitution ?? 0.3;
      sDef.filter.groupIndex = -3;
      sDef.filter.categoryBits = CATEGORY_WORLD;
      sDef.filter.maskBits = 0xffff;
      const sId = b2CreatePolygonShape(bId, sDef, b2MakeBox(toWorldSize(segW * 0.52), toWorldSize(thickness * 0.5)));

      const leftLocal = new b2Vec2(toWorldSize(-segW * 0.48), 0);
      const jDef = b2DefaultDistanceJointDef();
      jDef.bodyIdA = prevBodyId;
      jDef.bodyIdB = bId;
      jDef.localAnchorA = prevAnchor;
      jDef.localAnchorB = leftLocal;
      jDef.length = toWorldSize(4);
      jDef.enableSpring = true;
      jDef.hertz = sb.hertz ?? 5.5;
      jDef.dampingRatio = sb.dampingRatio ?? 0.35;
      jDef.collideConnected = false;
      b2CreateDistanceJoint(this.worldId, jDef);

      this.springLinks.push({
        bodyA: prevBodyId,
        bodyB: bId,
        anchorA: prevAnchor,
        anchorB: leftLocal,
      });

      this.registerBodyMeta({
        id: `${sb.id}_seg_${i}`,
        bodyId: bId,
        shapeIds: [sId],
        kind: 'bridgePlank',
        role: 'neutral',
        width: segW,
        height: thickness,
        radius: 0,
        controllable: false,
        baseGravityScale: 1,
        activeFieldIds: new Set(),
      });

      prevBodyId = bId;
      prevAnchor = new b2Vec2(toWorldSize(segW * 0.48), 0);
    }

    const endAnchor = toWorldPos(sb.x2, sb.y2);
    const endDef = b2DefaultDistanceJointDef();
    endDef.bodyIdA = prevBodyId;
    endDef.bodyIdB = this.groundBodyId;
    endDef.localAnchorA = prevAnchor;
    endDef.localAnchorB = endAnchor;
    endDef.length = toWorldSize(4);
    endDef.enableSpring = true;
    endDef.hertz = sb.hertz ?? 5.5;
    endDef.dampingRatio = sb.dampingRatio ?? 0.35;
    endDef.collideConnected = false;
    b2CreateDistanceJoint(this.worldId, endDef);
  }

  private createBreakable(br: BreakableSpec): void {
    const bDef = b2DefaultBodyDef();
    bDef.type = b2BodyType.b2_dynamicBody;
    bDef.position = toWorldPos(br.x, br.y);
    bDef.rotation = toWorldRot(degToRad(br.angleDeg ?? 0));
    const bId = b2CreateBody(this.worldId, bDef);

    const sDef = b2DefaultShapeDef();
    sDef.density = br.material === 'glass' ? 1.2 : 1.5;
    sDef.friction = br.friction ?? 0.3;
    sDef.restitution = br.restitution ?? 0.15;
    sDef.enableHitEvents = true;
    sDef.enableContactEvents = true;
    sDef.filter.categoryBits = CATEGORY_WORLD;
    sDef.filter.maskBits = 0xffff;
    const sId = b2CreatePolygonShape(bId, sDef, b2MakeBox(toWorldSize(br.w * 0.5), toWorldSize(br.h * 0.5)));

    let jointId: b2JointId | null = null;
    if (!br.dynamic) {
      const wDef = b2DefaultWeldJointDef();
      wDef.bodyIdA = this.groundBodyId;
      wDef.bodyIdB = bId;
      wDef.localAnchorA = toWorldPos(br.x, br.y);
      wDef.localAnchorB = new b2Vec2(0, 0);
      wDef.referenceAngle = -degToRad(br.angleDeg ?? 0);
      wDef.collideConnected = false;
      jointId = b2CreateWeldJoint(this.worldId, wDef);
    }

    this.breakables.push({
      spec: br,
      bodyId: bId,
      shapeId: sId,
      jointId,
      broken: false,
    });

    this.registerBodyMeta({
      id: br.id,
      bodyId: bId,
      shapeIds: [sId],
      kind: 'breakable',
      role: 'neutral',
      width: br.w,
      height: br.h,
      radius: 0,
      material: br.material,
      controllable: false,
      baseGravityScale: 1,
      activeFieldIds: new Set(),
    });
  }

  private createWheelCart(cart: WheelCartSpec): void {
    const ctrl = cart.controllable ?? true;
    const chassisDef = b2DefaultBodyDef();
    chassisDef.type = b2BodyType.b2_dynamicBody;
    chassisDef.position = toWorldPos(cart.x, cart.y);
    const chassisId = b2CreateBody(this.worldId, chassisDef);

    const chassisShapeDef = b2DefaultShapeDef();
    chassisShapeDef.density = 1.4;
    chassisShapeDef.friction = cart.friction ?? this.currentFriction;
    chassisShapeDef.restitution = cart.restitution ?? this.currentRestitution;
    chassisShapeDef.enableSensorEvents = true;
    chassisShapeDef.enableHitEvents = true;
    chassisShapeDef.filter.groupIndex = -4;
    chassisShapeDef.filter.categoryBits = CATEGORY_ACTOR;
    chassisShapeDef.filter.maskBits = 0xffff;
    const chassisShape = b2CreatePolygonShape(
      chassisId,
      chassisShapeDef,
      b2MakeRoundedBox(toWorldSize(cart.chassisW * 0.5), toWorldSize(cart.chassisH * 0.5), toWorldSize(6)),
    );

    this.registerBodyMeta({
      id: cart.id,
      bodyId: chassisId,
      shapeIds: [chassisShape],
      kind: 'cartChassis',
      role: cart.role,
      width: cart.chassisW,
      height: cart.chassisH,
      radius: 0,
      controllable: ctrl,
      baseGravityScale: 1,
      activeFieldIds: new Set(),
    });

    const wheelOffsets = [-cart.wheelOffsetX, cart.wheelOffsetX];
    wheelOffsets.forEach((ox, idx) => {
      const wx = cart.x + ox;
      const wy = cart.y + cart.wheelOffsetY;
      const wDef = b2DefaultBodyDef();
      wDef.type = b2BodyType.b2_dynamicBody;
      wDef.position = toWorldPos(wx, wy);
      const wId = b2CreateBody(this.worldId, wDef);

      const wsDef = b2DefaultShapeDef();
      wsDef.density = 1.6;
      wsDef.friction = cart.friction ?? Math.max(0.7, this.currentFriction);
      wsDef.restitution = cart.restitution ?? this.currentRestitution;
      wsDef.enableSensorEvents = true;
      wsDef.enableHitEvents = true;
      wsDef.filter.groupIndex = -4;
      wsDef.filter.categoryBits = CATEGORY_ACTOR;
      wsDef.filter.maskBits = 0xffff;

      const circle = new b2Circle();
      circle.center = new b2Vec2(0, 0);
      circle.radius = toWorldSize(cart.wheelRadius);
      const wShape = b2CreateCircleShape(wId, wsDef, circle);

      const wjDef = b2DefaultWheelJointDef();
      wjDef.bodyIdA = chassisId;
      wjDef.bodyIdB = wId;
      wjDef.localAnchorA = new b2Vec2(toWorldSize(ox), toWorldSize(-cart.wheelOffsetY));
      wjDef.localAnchorB = new b2Vec2(0, 0);
      wjDef.localAxisA = new b2Vec2(0, 1);
      wjDef.enableSpring = true;
      wjDef.hertz = cart.suspensionHertz ?? 5.5;
      wjDef.dampingRatio = cart.suspensionDampingRatio ?? 0.65;
      wjDef.enableLimit = true;
      wjDef.lowerTranslation = toWorldSize(-14);
      wjDef.upperTranslation = toWorldSize(14);
      wjDef.enableMotor = Boolean(cart.enableMotor);
      wjDef.motorSpeed = cart.motorSpeed ?? 0;
      wjDef.maxMotorTorque = cart.maxMotorTorque ?? 120;
      wjDef.collideConnected = false;
      const jointId = b2CreateWheelJoint(this.worldId, wjDef);
      this.wheelJoints.push({ jointId, role: cart.role, controllable: ctrl });

      this.registerBodyMeta({
        id: `${cart.id}_wheel_${idx}`,
        bodyId: wId,
        shapeIds: [wShape],
        kind: 'cartWheel',
        role: 'neutral',
        width: cart.wheelRadius * 2,
        height: cart.wheelRadius * 2,
        radius: cart.wheelRadius,
        controllable: ctrl,
        baseGravityScale: 1,
        activeFieldIds: new Set(),
      });
    });
  }

  createActor(actor: ActorSpec): string {
    const controllable = actor.controllable ?? (actor.role === 'good' || actor.role === 'bad');
    const bDef = b2DefaultBodyDef();
    bDef.type = b2BodyType.b2_dynamicBody;
    bDef.position = toWorldPos(actor.x, actor.y);
    bDef.rotation = toWorldRot(degToRad(actor.angleDeg ?? 0));
    bDef.gravityScale = actor.gravityScale ?? (controllable ? this.currentGravityScale : 1);
    bDef.linearDamping = actor.linearDamping ?? (controllable ? this.currentDamping : 0);
    bDef.angularDamping = actor.angularDamping ?? 0;
    bDef.isBullet = Boolean(actor.isBullet);
    bDef.fixedRotation = Boolean(actor.fixedRotation);
    if (actor.initialVelocity) {
      bDef.linearVelocity = toWorldVec(actor.initialVelocity.x, actor.initialVelocity.y);
    }
    if (actor.initialAngularVelocity !== undefined) {
      bDef.angularVelocity = -actor.initialAngularVelocity;
    }

    const bId = b2CreateBody(this.worldId, bDef);

    const sDef = b2DefaultShapeDef();
    sDef.density = actor.density ?? (actor.kind.includes('Ball') ? 1.8 : 1.0);
    sDef.friction = actor.friction ?? (controllable ? this.currentFriction : 0.5);
    sDef.restitution = actor.restitution ?? (controllable ? this.currentRestitution : 0.2);
    sDef.enableSensorEvents = true;
    sDef.enableContactEvents = true;
    sDef.enableHitEvents = true;
    sDef.enablePreSolveEvents = this.oneWayShapeMeta.size > 0;
    sDef.filter.categoryBits = CATEGORY_ACTOR;
    sDef.filter.maskBits = 0xffff;

    let shapeId: b2ShapeId;
    let width = actor.width ?? 116;
    let height = actor.height ?? 78;
    let radius = actor.radius ?? 46;

    if (actor.kind === 'goodBall' || actor.kind === 'badBall' || actor.kind === 'decoyBall') {
      width = radius * 2;
      height = radius * 2;
      const circle = new b2Circle();
      circle.center = new b2Vec2(0, 0);
      circle.radius = toWorldSize(radius);
      shapeId = b2CreateCircleShape(bId, sDef, circle);
    } else if (actor.kind === 'goodCapsule') {
      radius = actor.radius ?? 26;
      width = actor.width ?? 116;
      height = radius * 2;
      const halfSpine = Math.max(2, width * 0.5 - radius);
      const capsule = new b2Capsule();
      capsule.center1 = new b2Vec2(toWorldSize(-halfSpine), 0);
      capsule.center2 = new b2Vec2(toWorldSize(halfSpine), 0);
      capsule.radius = toWorldSize(radius);
      shapeId = b2CreateCapsuleShape(bId, sDef, capsule);
    } else {
      radius = 0;
      shapeId = b2CreatePolygonShape(
        bId,
        sDef,
        b2MakeRoundedBox(toWorldSize(width * 0.5), toWorldSize(height * 0.5), toWorldSize(5)),
      );
    }

    if (actor.initialImpulse) {
      const imp = toWorldVec(actor.initialImpulse.x, actor.initialImpulse.y);
      if (actor.initialImpulse.offsetX !== undefined || actor.initialImpulse.offsetY !== undefined) {
        const worldPt = b2Body_GetWorldPoint(
          bId,
          toWorldVec(toWorldSize(actor.initialImpulse.offsetX ?? 0), toWorldSize(actor.initialImpulse.offsetY ?? 0)),
        );
        b2Body_ApplyLinearImpulse(bId, imp, worldPt, true);
      } else {
        b2Body_ApplyLinearImpulseToCenter(bId, imp, true);
      }
    }

    this.registerBodyMeta({
      id: actor.id,
      bodyId: bId,
      shapeIds: [shapeId],
      kind: actor.kind,
      role: actor.role,
      width,
      height,
      radius,
      controllable,
      baseGravityScale: actor.gravityScale ?? (controllable ? this.currentGravityScale : 1),
      activeFieldIds: new Set(),
    });

    return actor.id;
  }

  // --- Player Physics Controls ---

  setControllableFriction(val: number): void {
    this.currentFriction = val;
    for (const meta of this.bodies.values()) {
      if (meta.controllable) {
        for (const sId of meta.shapeIds) {
          if (b2Shape_IsValid(sId)) {
            b2Shape_SetFriction(sId, val);
          }
        }
        this.applyMaterialChange(meta.bodyId);
      }
    }
  }

  /**
   * Material changes must reach bodies that are already touching something: wake the
   * body (a sleeping body ignores new friction) and re-mix its live contacts.
   */
  private applyMaterialChange(bodyId: b2BodyId): void {
    if (!b2Body_IsValid(bodyId)) return;
    b2Body_SetAwake(bodyId, true);
    refreshBodyContactMaterials(this.worldId, bodyId);
  }

  setControllableRestitution(val: number): void {
    this.currentRestitution = val;
    for (const meta of this.bodies.values()) {
      if (meta.controllable) {
        for (const sId of meta.shapeIds) {
          if (b2Shape_IsValid(sId)) {
            b2Shape_SetRestitution(sId, val);
          }
        }
        this.applyMaterialChange(meta.bodyId);
      }
    }
  }

  setControllableDamping(val: number): void {
    this.currentDamping = val;
    for (const meta of this.bodies.values()) {
      if (meta.controllable && b2Body_IsValid(meta.bodyId)) {
        b2Body_SetLinearDamping(meta.bodyId, val);
        b2Body_SetAwake(meta.bodyId, true);
      }
    }
  }

  setControllableGravityScale(val: number): void {
    this.currentGravityScale = val;
    for (const meta of this.bodies.values()) {
      if (meta.controllable && b2Body_IsValid(meta.bodyId)) {
        meta.baseGravityScale = val;
        if (meta.activeFieldIds.size === 0) {
          b2Body_SetGravityScale(meta.bodyId, val);
        }
        b2Body_SetAwake(meta.bodyId, true);
      }
    }
  }

  setGravity(gx: number, gy: number): void {
    this.currentGravityX = gx;
    this.currentGravityY = gy;
    b2World_SetGravity(this.worldId, toWorldVec(gx, gy));
    for (const meta of this.bodies.values()) {
      if (b2Body_IsValid(meta.bodyId)) {
        // Wake dynamic bodies when gravity changes
        const pos = b2Body_GetPosition(meta.bodyId);
        b2Body_ApplyForceToCenter(meta.bodyId, new b2Vec2(0, 0), true);
        void pos;
      }
    }
  }

  applyControllableTorque(torque: number): void {
    // Screen clockwise torque is negative in Box2D Y-up space
    const worldTorque = -torque;
    for (const meta of this.bodies.values()) {
      if (meta.controllable && b2Body_IsValid(meta.bodyId)) {
        b2Body_ApplyTorque(meta.bodyId, worldTorque, true);
      }
    }
    for (const wj of this.wheelJoints) {
      if (wj.controllable && b2Joint_IsValid(wj.jointId)) {
        b2WheelJoint_SetMotorSpeed(wj.jointId, torque > 0 ? -12 : torque < 0 ? 12 : 0);
      }
    }
  }

  triggerTag(tag: string): boolean {
    let anyTriggered = false;
    for (const h of this.hinges) {
      if (h.spec.triggerTag === tag) {
        if (h.spec.triggeredMotorSpeed !== undefined) {
          h.motorSpeed = h.triggered ? h.spec.motorSpeed ?? 0 : h.spec.triggeredMotorSpeed;
          b2RevoluteJoint_EnableMotor(h.jointId, true);
          b2RevoluteJoint_SetMotorSpeed(h.jointId, h.motorSpeed);
          h.triggered = !h.triggered;
          anyTriggered = true;
        } else {
          h.motorSpeed = -h.motorSpeed;
          b2RevoluteJoint_EnableMotor(h.jointId, true);
          b2RevoluteJoint_SetMotorSpeed(h.jointId, h.motorSpeed);
          anyTriggered = true;
        }
      }
    }
    for (const p of this.pistons) {
      if (p.spec.triggerTag === tag) {
        if (p.spec.triggeredMotorSpeed !== undefined) {
          p.motorSpeed = p.triggered ? p.spec.motorSpeed ?? 0 : p.spec.triggeredMotorSpeed;
          b2PrismaticJoint_EnableMotor(p.jointId, true);
          b2PrismaticJoint_SetMotorSpeed(p.jointId, p.motorSpeed);
          p.triggered = !p.triggered;
          anyTriggered = true;
        }
      }
    }
    return anyTriggered;
  }

  detonateAllBombs(): StepExplosionEvent[] {
    const out: StepExplosionEvent[] = [];
    for (const bomb of this.bombs) {
      if (!bomb.detonated) {
        this.detonateBomb(bomb);
        out.push({ x: bomb.spec.x, y: bomb.spec.y, radiusPx: bomb.spec.radiusPx });
      }
    }
    return out;
  }

  private detonateBomb(bomb: BombState): void {
    bomb.detonated = true;
    bomb.detonatedAtSec = this.elapsedSec;
    const center = toWorldPos(bomb.spec.x, bomb.spec.y);
    const radiusM = toWorldSize(bomb.spec.radiusPx);

    // Raycast-occluded radial shockwave + Box2D AABB query
    const aabb = new b2AABB(center.x - radiusM, center.y - radiusM, center.x + radiusM, center.y + radiusM);
    const qFilter = b2DefaultQueryFilter();
    const visitedBodies = new Set<string>();

    b2World_OverlapAABB(
      this.worldId,
      aabb,
      qFilter,
      (shapeId) => {
        const bId = b2Shape_GetBody(shapeId);
        const key = bodyKey(bId);
        if (visitedBodies.has(key)) return true;
        visitedBodies.add(key);

        const meta = this.getBodyMetaByBodyId(bId);
        if (!meta || meta.kind === 'banner' || meta.kind === 'screw') return true;

        const targetPos = b2Body_GetPosition(bId);
        const dx = targetPos.x - center.x;
        const dy = targetPos.y - center.y;
        const dist = Math.hypot(dx, dy);
        if (dist > radiusM || dist < 1e-4) return true;

        // Line-of-sight occlusion raycast against world geometry
        const rayFilter = b2DefaultQueryFilter();
        rayFilter.maskBits = CATEGORY_WORLD | CATEGORY_ACTOR;
        const hit = castRayClosestSafe(this.worldId, center, new b2Vec2(dx, dy), rayFilter);
        if (hit.hit && hit.shapeId) {
          const hitBody = b2Shape_GetBody(hit.shapeId);
          if (!B2_ID_EQUALS(hitBody, bId) && hit.fraction < 0.92) {
            return true; // Blocked by wall/shield!
          }
        }

        const falloff = Math.max(0.15, 1 - dist / radiusM);
        const impulseMag = bomb.spec.magnitude * falloff;
        const imp = new b2Vec2((dx / dist) * impulseMag, (dy / dist) * impulseMag);
        b2Body_ApplyLinearImpulseToCenter(bId, imp, true);
        return true;
      },
      null,
    );
  }

  // --- Mouse Drag Joint (Sandbox / Interactive Lessons) ---

  startDrag(px: number, py: number): boolean {
    this.endDrag();
    const pt = toWorldPos(px, py);
    const pad = toWorldSize(12);
    const aabb = new b2AABB(pt.x - pad, pt.y - pad, pt.x + pad, pt.y + pad);
    const filter = b2DefaultQueryFilter();
    filter.maskBits = CATEGORY_ACTOR | CATEGORY_WORLD;

    let hitBodyId: b2BodyId | null = null;
    b2World_OverlapAABB(
      this.worldId,
      aabb,
      filter,
      (shapeId) => {
        if (!b2Shape_IsValid(shapeId)) return true;
        const bId = b2Shape_GetBody(shapeId);
        const meta = this.getBodyMetaByBodyId(bId);
        if (meta && meta.kind !== 'screw' && meta.kind !== 'banner') {
          hitBodyId = bId;
          return false;
        }
        return true;
      },
      null,
    );

    if (!hitBodyId) return false;

    const mDef = b2DefaultMouseJointDef();
    mDef.bodyIdA = this.groundBodyId;
    mDef.bodyIdB = hitBodyId;
    mDef.target = pt;
    mDef.hertz = 6.0;
    mDef.dampingRatio = 0.7;
    mDef.maxForce = 1200;
    this.mouseJointId = b2CreateMouseJoint(this.worldId, mDef);
    return true;
  }

  moveDrag(px: number, py: number): void {
    if (this.mouseJointId && b2Joint_IsValid(this.mouseJointId)) {
      b2MouseJoint_SetTarget(this.mouseJointId, toWorldPos(px, py));
    }
  }

  endDrag(): void {
    if (this.mouseJointId && b2Joint_IsValid(this.mouseJointId)) {
      b2DestroyJoint(this.mouseJointId);
    }
    this.mouseJointId = null;
  }

  // --- Step Loop ---

  step(deltaSec: number): StepResult {
    const impacts: StepImpactEvent[] = [];
    const shatters: Array<{ x: number; y: number; material: 'glass' | 'crate' }> = [];
    const explosions: StepExplosionEvent[] = [];
    const switches: string[] = [];

    if (!this.paused && this.status === 'playing') {
      const clampedDelta = Math.min(deltaSec, 0.1);
      this.accumulator += clampedDelta;

      while (this.accumulator >= FIXED_TIMESTEP) {
        this.stepSingleTick(impacts, shatters, explosions, switches);
        this.accumulator -= FIXED_TIMESTEP;
        if (this.status !== 'playing') break;
      }
    }

    return {
      status: this.status,
      failReason: this.failReason,
      impacts,
      shatters,
      explosions,
      switches,
      telemetry: this.collectTelemetry(),
    };
  }

  private stepSingleTick(
    impacts: StepImpactEvent[],
    shatters: Array<{ x: number; y: number; material: 'glass' | 'crate' }>,
    explosions: StepExplosionEvent[],
    switches: string[],
  ): void {
    this.elapsedSec += FIXED_TIMESTEP;

    // 1. Apply continuous field forces (wind/boost) and conveyor surface forces
    this.applyContinuousFields();
    this.applyConveyorDrives();

    // 2. Process timed events (e.g. Level 10 gravity inversion burst)
    this.processTimedEvents();

    // 3. Step Box2D v3 world
    b2World_Step(this.worldId, FIXED_TIMESTEP, SUB_STEP_COUNT);

    // 4. Process sensor events
    this.processSensorEvents(switches);

    // 5. Process contact & hit events (impacts, conveyors, breakables, contact bombs)
    this.processContactEvents(impacts, shatters, explosions);

    // 6. Update real-time raycast lasers
    this.updateLasers(switches);

    // 7. Evaluate win / fail conditions
    this.evaluateOutcome();
  }

  private applyContinuousFields(): void {
    for (const z of this.zones.values()) {
      if (z.spec.kind !== 'wind' && z.spec.kind !== 'boost') continue;
      const force = toWorldVec(z.spec.forceX ?? 0, z.spec.forceY ?? 0);
      for (const bKey of z.overlappingBodyKeys) {
        const meta = this.bodies.get(bKey);
        if (meta && b2Body_IsValid(meta.bodyId)) {
          b2Body_ApplyForceToCenter(meta.bodyId, force, true);
        }
      }
    }
  }

  private applyConveyorDrives(): void {
    if (this.conveyorShapes.size === 0) return;
    for (const [bMapKey, shapeKeys] of this.activeConveyorTouches.entries()) {
      if (shapeKeys.size === 0) continue;
      const meta = this.bodies.get(bMapKey);
      if (!meta || !b2Body_IsValid(meta.bodyId)) continue;

      for (const sKey of shapeKeys) {
        const conv = this.conveyorShapes.get(sKey);
        if (!conv) continue;
        const bodyFriction = meta.shapeIds[0] && b2Shape_IsValid(meta.shapeIds[0]) ? b2Shape_GetFriction(meta.shapeIds[0]) : 0.5;
        const grip = Math.min(1.0, Math.max(0.0, Math.min(bodyFriction, conv.beltFriction)));
        if (grip <= 0.02) continue;

        const targetSpeedM = toWorldSize(conv.speedPx);
        const vel = b2Body_GetLinearVelocity(meta.bodyId);
        const currentAlong = vel.x * conv.dirX + vel.y * conv.dirY;
        const diff = targetSpeedM - currentAlong;
        const mass = Math.max(0.5, toWorldSize(meta.width) * toWorldSize(Math.max(meta.height, 20)));
        const forceMag = diff * grip * mass * 16;
        b2Body_ApplyForceToCenter(meta.bodyId, new b2Vec2(conv.dirX * forceMag, conv.dirY * forceMag), true);
      }
    }
  }

  private processTimedEvents(): void {
    if (!this.level.timedEvents) return;
    for (const te of this.level.timedEvents) {
      if (!this.timedEventsDone.has(te.id) && te.triggerOnActorYBelow) {
        const meta = this.bodies.get(te.triggerOnActorYBelow.actorId);
        if (meta && b2Body_IsValid(meta.bodyId)) {
          const pos = toScreenPos(b2Body_GetPosition(meta.bodyId));
          if (pos.y >= te.triggerOnActorYBelow.yPx) {
            this.timedEventsDone.add(te.id);
            if (te.duringGravity) {
              this.setGravity(te.duringGravity.x, te.duringGravity.y);
            }
            if (te.duringTorque) {
              b2Body_ApplyTorque(meta.bodyId, -te.duringTorque, true);
            }
            this.timedEventsActive.set(te.id, {
              remainingSec: te.durationMs / 1000,
              afterGravity: te.afterGravity,
              afterAngularVelocity: te.afterAngularVelocity,
            });
          }
        }
      }
    }

    for (const [id, active] of this.timedEventsActive.entries()) {
      active.remainingSec -= FIXED_TIMESTEP;
      if (active.remainingSec <= 0) {
        this.timedEventsActive.delete(id);
        if (active.afterGravity) {
          this.setGravity(active.afterGravity.x, active.afterGravity.y);
        }
        if (active.afterAngularVelocity !== undefined) {
          for (const meta of this.bodies.values()) {
            if (meta.controllable && b2Body_IsValid(meta.bodyId)) {
              b2Body_SetAngularVelocity(meta.bodyId, -active.afterAngularVelocity);
            }
          }
        }
      }
    }
  }

  private processSensorEvents(switches: string[]): void {
    const events = b2World_GetSensorEvents(this.worldId);
    for (let i = 0; i < events.beginCount; i++) {
      const ev = events.beginEvents[i];
      const zoneId = this.sensorShapeToZoneId.get(shapeKey(ev.sensorShapeId));
      const actorId = this.shapeIdToBodyKey.get(shapeKey(ev.visitorShapeId));
      if (!zoneId || !actorId) continue;

      const zone = this.zones.get(zoneId);
      const meta = this.bodies.get(actorId);
      if (!zone || !meta) continue;

      zone.overlappingBodyKeys.add(actorId);
      meta.activeFieldIds.add(zoneId);

      if (zone.spec.kind === 'antigravity') {
        b2Body_SetGravityScale(meta.bodyId, zone.spec.gravityScale ?? -1);
      } else if (zone.spec.kind === 'zeroG') {
        b2Body_SetGravityScale(meta.bodyId, zone.spec.gravityScale ?? 0);
      } else if (zone.spec.kind === 'heavyG') {
        b2Body_SetGravityScale(meta.bodyId, zone.spec.gravityScale ?? 2.4);
      } else if (zone.spec.kind === 'pressurePlate' && !zone.triggered) {
        zone.triggered = true;
        if (zone.spec.triggerTag) {
          this.triggerTag(zone.spec.triggerTag);
          switches.push(zone.spec.triggerTag);
        }
      }
    }

    for (let i = 0; i < events.endCount; i++) {
      const ev = events.endEvents[i];
      const zoneId = this.sensorShapeToZoneId.get(shapeKey(ev.sensorShapeId));
      const actorId = this.shapeIdToBodyKey.get(shapeKey(ev.visitorShapeId));
      if (!zoneId || !actorId) continue;

      const zone = this.zones.get(zoneId);
      const meta = this.bodies.get(actorId);
      if (!zone || !meta) continue;

      zone.overlappingBodyKeys.delete(actorId);
      meta.activeFieldIds.delete(zoneId);

      if (
        (zone.spec.kind === 'antigravity' || zone.spec.kind === 'zeroG' || zone.spec.kind === 'heavyG') &&
        b2Body_IsValid(meta.bodyId)
      ) {
        // Restore base or any remaining active gravity field
        let restored = meta.baseGravityScale;
        for (const remId of meta.activeFieldIds) {
          const rem = this.zones.get(remId);
          if (rem?.spec.kind === 'antigravity') restored = rem.spec.gravityScale ?? -1;
          else if (rem?.spec.kind === 'zeroG') restored = rem.spec.gravityScale ?? 0;
          else if (rem?.spec.kind === 'heavyG') restored = rem.spec.gravityScale ?? 2.4;
        }
        b2Body_SetGravityScale(meta.bodyId, restored);
      }
    }
  }

  private processContactEvents(
    impacts: StepImpactEvent[],
    shatters: Array<{ x: number; y: number; material: 'glass' | 'crate' }>,
    explosions: StepExplosionEvent[],
  ): void {
    const events = b2World_GetContactEvents(this.worldId);

    // Conveyor contact tracking
    for (let i = 0; i < events.beginCount; i++) {
      const ev = events.beginEvents[i];
      this.handleConveyorTouch(ev.shapeIdA, ev.shapeIdB, true);
      this.handleConveyorTouch(ev.shapeIdB, ev.shapeIdA, true);
      this.checkContactBomb(ev.shapeIdA, ev.shapeIdB, explosions);
    }
    for (let i = 0; i < events.endCount; i++) {
      const ev = events.endEvents[i];
      this.handleConveyorTouch(ev.shapeIdA, ev.shapeIdB, false);
      this.handleConveyorTouch(ev.shapeIdB, ev.shapeIdA, false);
    }

    // Impact & breakable hit events
    for (let i = 0; i < events.hitCount; i++) {
      const hit = events.hitEvents[i];
      const sp = toScreenPos({ x: hit.pointX, y: hit.pointY });
      const restA = b2Shape_IsValid(hit.shapeIdA) ? b2Shape_GetRestitution(hit.shapeIdA) : 0.2;
      const restB = b2Shape_IsValid(hit.shapeIdB) ? b2Shape_GetRestitution(hit.shapeIdB) : 0.2;
      impacts.push({
        x: sp.x,
        y: sp.y,
        speed: hit.approachSpeed,
        isBouncy: Math.max(restA, restB) >= 0.55,
      });

      this.checkBreakableHit(hit.shapeIdA, hit.approachSpeed, shatters);
      this.checkBreakableHit(hit.shapeIdB, hit.approachSpeed, shatters);
    }
  }

  private handleConveyorTouch(convShape: b2ShapeId, otherShape: b2ShapeId, begin: boolean): void {
    const cKey = shapeKey(convShape);
    if (!this.conveyorShapes.has(cKey)) return;
    const actorId = this.shapeIdToBodyKey.get(shapeKey(otherShape));
    if (!actorId) return;

    let set = this.activeConveyorTouches.get(actorId);
    if (!set) {
      set = new Set();
      this.activeConveyorTouches.set(actorId, set);
    }
    if (begin) set.add(cKey);
    else set.delete(cKey);
  }

  private checkContactBomb(shapeA: b2ShapeId, shapeB: b2ShapeId, explosions: StepExplosionEvent[]): void {
    const keyA = this.shapeIdToBodyKey.get(shapeKey(shapeA));
    const keyB = this.shapeIdToBodyKey.get(shapeKey(shapeB));
    const actorIds = [keyA, keyB];
    for (const id of actorIds) {
      if (!id) continue;
      const meta = this.bodies.get(id);
      if (!meta || (meta.role !== 'good' && meta.role !== 'bad')) continue;
      const pos = toScreenPos(b2Body_GetPosition(meta.bodyId));
      for (const bomb of this.bombs) {
        if (!bomb.detonated && bomb.spec.triggerMode === 'contact') {
          if (Math.hypot(pos.x - bomb.spec.x, pos.y - bomb.spec.y) <= bomb.spec.radiusPx * 0.45) {
            this.detonateBomb(bomb);
            explosions.push({ x: bomb.spec.x, y: bomb.spec.y, radiusPx: bomb.spec.radiusPx });
          }
        }
      }
    }
  }

  private checkBreakableHit(
    shapeId: b2ShapeId,
    approachSpeed: number,
    shatters: Array<{ x: number; y: number; material: 'glass' | 'crate' }>,
  ): void {
    for (const br of this.breakables) {
      if (br.broken) continue;
      if (!B2_ID_EQUALS(br.shapeId, shapeId)) continue;
      if (approachSpeed < br.spec.breakSpeedThreshold) continue;

      br.broken = true;
      const pos = toScreenPos(b2Body_GetPosition(br.bodyId));
      const vel = b2Body_GetLinearVelocity(br.bodyId);
      const angle = toScreenAngle(b2Body_GetRotation(br.bodyId));

      if (br.jointId && b2Joint_IsValid(br.jointId)) {
        b2DestroyJoint(br.jointId);
      }
      b2DestroyBody(br.bodyId);
      this.bodies.delete(br.spec.id);
      this.bodyIdToKey.delete(bodyKey(br.bodyId));
      this.shapeIdToBodyKey.delete(shapeKey(br.shapeId));

      shatters.push({ x: pos.x, y: pos.y, material: br.spec.material });

      // Spawn 5 flying shard fragments
      const count = 5;
      for (let i = 0; i < count; i++) {
        const t = (i / (count - 1) - 0.5) * 0.7;
        const sx = pos.x + Math.cos(angle) * t * br.spec.w * 0.4 - Math.sin(angle) * t * br.spec.h * 0.5;
        const sy = pos.y + Math.sin(angle) * t * br.spec.w * 0.4 + Math.cos(angle) * t * br.spec.h * 0.5;
        const sw = Math.max(10, br.spec.w * 0.38);
        const sh = Math.max(10, br.spec.h / count);

        const sBodyDef = b2DefaultBodyDef();
        sBodyDef.type = b2BodyType.b2_dynamicBody;
        sBodyDef.position = toWorldPos(sx, sy);
        sBodyDef.linearVelocity = new b2Vec2(vel.x + (i - 2) * 1.4, vel.y + (i % 2 === 0 ? 1.8 : -1.0));
        sBodyDef.angularVelocity = (i - 2) * 3.5;
        const shardBodyId = b2CreateBody(this.worldId, sBodyDef);

        const sShapeDef = b2DefaultShapeDef();
        sShapeDef.density = 0.5;
        sShapeDef.friction = 0.35;
        sShapeDef.restitution = 0.3;
        sShapeDef.filter.categoryBits = CATEGORY_DECOR;
        sShapeDef.filter.maskBits = CATEGORY_WORLD;
        const shardShapeId = b2CreatePolygonShape(
          shardBodyId,
          sShapeDef,
          b2MakeBox(toWorldSize(sw * 0.5), toWorldSize(sh * 0.5)),
        );

        this.registerBodyMeta({
          id: `${br.spec.id}_shard_${i}`,
          bodyId: shardBodyId,
          shapeIds: [shardShapeId],
          kind: 'shard',
          role: 'neutral',
          width: sw,
          height: sh,
          radius: 0,
          material: br.spec.material,
          controllable: false,
          baseGravityScale: 1,
          activeFieldIds: new Set(),
        });
      }
    }
  }

  private updateLasers(switches: string[]): void {
    const qFilter = b2DefaultQueryFilter();
    qFilter.maskBits = CATEGORY_ACTOR | CATEGORY_WORLD;

    for (const laser of this.lasers) {
      const origin = toWorldPos(laser.spec.x1, laser.spec.y1);
      const end = toWorldPos(laser.spec.x2, laser.spec.y2);
      const translation = new b2Vec2(end.x - origin.x, end.y - origin.y);
      const res = castRayClosestSafe(this.worldId, origin, translation, qFilter);

      if (res.hit && res.shapeId) {
        const sp = toScreenPos(res.point);
        laser.hitX = sp.x;
        laser.hitY = sp.y;

        const actorKey = this.shapeIdToBodyKey.get(shapeKey(res.shapeId));
        const meta = actorKey ? this.bodies.get(actorKey) : undefined;
        const isDynamicHit = Boolean(meta && meta.kind !== 'banner' && meta.kind !== 'screw');
        laser.broken = isDynamicHit;
        if (isDynamicHit && !laser.triggered) {
          laser.triggered = true;
          this.triggerTag(laser.spec.triggerTag);
          switches.push(laser.spec.triggerTag);
        }
      } else {
        laser.hitX = laser.spec.x2;
        laser.hitY = laser.spec.y2;
        laser.broken = false;
      }
    }
  }

  private evaluateOutcome(): void {
    const goodActors = [...this.bodies.values()].filter((b) => b.role === 'good');
    const badActors = [...this.bodies.values()].filter((b) => b.role === 'bad');

    // Out-of-bounds or hazard check
    for (const z of this.zones.values()) {
      if (z.spec.kind === 'hazard') {
        for (const bKey of z.overlappingBodyKeys) {
          const meta = this.bodies.get(bKey);
          if (meta?.role === 'good') {
            this.status = 'lost';
            this.failReason = 'The Good unit fell into a hazard!';
            return;
          }
        }
      }
      if (z.spec.kind === 'badTarget') {
        for (const bKey of z.overlappingBodyKeys) {
          const meta = this.bodies.get(bKey);
          if (meta?.role === 'bad') {
            this.status = 'lost';
            this.failReason = 'The Bad unit reached its target zone!';
            return;
          }
        }
      }
    }

    for (const g of goodActors) {
      const pos = toScreenPos(b2Body_GetPosition(g.bodyId));
      if (pos.y > GAME_HEIGHT + 160 || pos.y < -350 || pos.x < -250 || pos.x > GAME_WIDTH + 250) {
        this.status = 'lost';
        this.failReason = 'The Good unit left the arena!';
        return;
      }
    }

    const targetZones = [...this.zones.values()].filter((z) => z.spec.kind === 'target');
    const isGoodSettled = (): boolean => {
      if (goodActors.length === 0) return false;
      return goodActors.every((g) => {
        const inTarget = targetZones.some((z) => z.overlappingBodyKeys.has(g.id));
        if (!inTarget) return false;
        const vel = b2Body_GetLinearVelocity(g.bodyId);
        const speed = Math.hypot(vel.x, vel.y);
        const angVel = Math.abs(b2Body_GetAngularVelocity(g.bodyId));
        return speed <= 0.35 && angVel <= 0.65;
      });
    };

    const isBadStopped = (): boolean => {
      if (badActors.length === 0) return false;
      if (this.timedEventsActive.size > 0) return false;
      for (const b of badActors) {
        const vel = b2Body_GetLinearVelocity(b.bodyId);
        const speed = Math.hypot(vel.x, vel.y);
        if (speed > 0.35) this.badEverMoved = true;
      }
      if (!this.badEverMoved && this.elapsedSec < 0.75) return false;
      return badActors.every((b) => {
        const pos = toScreenPos(b2Body_GetPosition(b.bodyId));
        if (pos.y > GAME_HEIGHT + 180) return false;
        const vel = b2Body_GetLinearVelocity(b.bodyId);
        const speed = Math.hypot(vel.x, vel.y);
        const angVel = Math.abs(b2Body_GetAngularVelocity(b.bodyId));
        return speed <= 0.22 && angVel <= 0.45;
      });
    };

    // Check bad fell off map when badTarget is on-screen -> wait, if bad falls into void in a level without hazards, consider fail if no floor? Keep simple: bad must stop safely on platform if winCondition requires it, or badTarget catches it.
    for (const b of badActors) {
      const pos = toScreenPos(b2Body_GetPosition(b.bodyId));
      if (pos.y > GAME_HEIGHT + 180) {
        this.status = 'lost';
        this.failReason = 'The Bad unit escaped off-screen!';
        return;
      }
    }

    let conditionMet = false;
    let holdNeeded = 0.45;
    if (this.level.winCondition === 'good_rest_in_target') {
      conditionMet = isGoodSettled();
      holdNeeded = 0.45;
    } else if (this.level.winCondition === 'bad_stopped_before_target') {
      conditionMet = isBadStopped();
      holdNeeded = 0.65;
    } else {
      conditionMet = isGoodSettled() && isBadStopped();
      holdNeeded = 0.5;
    }

    if (conditionMet) {
      this.settleTimer += FIXED_TIMESTEP;
      if (this.settleTimer >= holdNeeded) {
        this.status = 'won';
      }
    } else {
      this.settleTimer = Math.max(0, this.settleTimer - FIXED_TIMESTEP * 2);
    }
  }

  private collectTelemetry(): PhysicsTelemetry {
    const primary =
      [...this.bodies.values()].find((b) => b.role === 'good') ??
      [...this.bodies.values()].find((b) => b.role === 'bad');

    let primarySpeed = 0;
    let primaryAngularVel = 0;
    if (primary && b2Body_IsValid(primary.bodyId)) {
      const v = b2Body_GetLinearVelocity(primary.bodyId);
      primarySpeed = Math.hypot(v.x, v.y);
      primaryAngularVel = -b2Body_GetAngularVelocity(primary.bodyId);
    }

    const g = toScreenVec(b2World_GetGravity(this.worldId));
    const holdNeeded =
      this.level.winCondition === 'bad_stopped_before_target'
        ? 0.65
        : this.level.winCondition === 'hybrid_good_target_and_bad_stopped'
          ? 0.5
          : 0.45;

    return {
      primarySpeed,
      primaryAngularVel,
      gravityX: g.x,
      gravityY: g.y,
      friction: this.currentFriction,
      restitution: this.currentRestitution,
      damping: this.currentDamping,
      gravityScale: this.currentGravityScale,
      elapsedSec: this.elapsedSec,
      settleProgress: Math.min(1, this.settleTimer / holdNeeded),
    };
  }

  getBodySnapshots(): BodySnapshot[] {
    const out: BodySnapshot[] = [];
    for (const meta of this.bodies.values()) {
      if (!b2Body_IsValid(meta.bodyId)) continue;
      const xf = b2Body_GetTransform(meta.bodyId);
      const pos = toScreenPos(xf.p);
      const vel = toScreenVec(b2Body_GetLinearVelocity(meta.bodyId));
      out.push({
        id: meta.id,
        bodyId: meta.bodyId,
        x: pos.x,
        y: pos.y,
        angle: toScreenAngle(xf.q),
        vx: vel.x,
        vy: vel.y,
        angularVelocity: -b2Body_GetAngularVelocity(meta.bodyId),
        mass: 1,
        kind: meta.kind,
        role: meta.role,
        width: meta.width,
        height: meta.height,
        radius: meta.radius,
        style: meta.style,
        material: meta.material,
        controllable: meta.controllable,
        gravityScale: meta.baseGravityScale,
      });
    }
    return out;
  }

  getLasers(): LaserState[] {
    return this.lasers;
  }

  getBombs(): BombState[] {
    return this.bombs;
  }

  getZones(): ZoneRuntime[] {
    return [...this.zones.values()];
  }

  getSpringLinks(): Array<{ x1: number; y1: number; x2: number; y2: number }> {
    const out: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
    for (const link of this.springLinks) {
      if (!b2Body_IsValid(link.bodyA) || !b2Body_IsValid(link.bodyB)) continue;
      const xfA = b2Body_GetTransform(link.bodyA);
      const xfB = b2Body_GetTransform(link.bodyB);
      const pA = toScreenPos(
        new b2Vec2(
          xfA.p.x + xfA.q.c * link.anchorA.x - xfA.q.s * link.anchorA.y,
          xfA.p.y + xfA.q.s * link.anchorA.x + xfA.q.c * link.anchorA.y,
        ),
      );
      const pB = toScreenPos(
        new b2Vec2(
          xfB.p.x + xfB.q.c * link.anchorB.x - xfB.q.s * link.anchorB.y,
          xfB.p.y + xfB.q.s * link.anchorB.x + xfB.q.c * link.anchorB.y,
        ),
      );
      out.push({ x1: pA.x, y1: pA.y, x2: pB.x, y2: pB.y });
    }
    return out;
  }

  getActorPosition(actorId: string): { x: number; y: number } | null {
    const meta = this.bodies.get(actorId);
    if (!meta || !b2Body_IsValid(meta.bodyId)) return null;
    return toScreenPos(b2Body_GetPosition(meta.bodyId));
  }

  getActorVelocity(actorId: string): { vx: number; vy: number } | null {
    const meta = this.bodies.get(actorId);
    if (!meta || !b2Body_IsValid(meta.bodyId)) return null;
    const v = toScreenVec(b2Body_GetLinearVelocity(meta.bodyId));
    return { vx: v.x, vy: v.y };
  }

  teleportBody(actorId: string, px: number, py: number, angleDeg = 0): void {
    const meta = this.bodies.get(actorId);
    if (!meta || !b2Body_IsValid(meta.bodyId)) return;
    b2Body_SetTransform(meta.bodyId, toWorldPos(px, py), toWorldRot(degToRad(angleDeg)));
    b2Body_SetLinearVelocity(meta.bodyId, new b2Vec2(0, 0));
    b2Body_SetAngularVelocity(meta.bodyId, 0);
  }
}
