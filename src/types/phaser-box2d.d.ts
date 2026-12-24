declare module 'phaser-box2d/world' {
  export class b2World {
    worldId: number;
    revision: number;
    inUse: boolean;
    preSolveFcn: unknown;
    preSolveContext: unknown;
    customFilterFcn: unknown;
    customFilterContext: unknown;
  }
  export function b2GetWorld(index: number): b2World;
}

declare module 'phaser-box2d' {
  export const STATIC: number;
  export const KINEMATIC: number;
  export const DYNAMIC: number;

  export const b2BodyType: {
    b2_staticBody: number;
    b2_kinematicBody: number;
    b2_dynamicBody: number;
    b2_bodyTypeCount: number;
  };

  export const b2ShapeType: {
    b2_circleShape: number;
    b2_capsuleShape: number;
    b2_segmentShape: number;
    b2_polygonShape: number;
    b2_chainSegmentShape: number;
    b2_shapeTypeCount: number;
  };

  export const b2JointType: {
    b2_distanceJoint: number;
    b2_motorJoint: number;
    b2_mouseJoint: number;
    b2_prismaticJoint: number;
    b2_revoluteJoint: number;
    b2_weldJoint: number;
    b2_wheelJoint: number;
    b2_unknown: number;
  };

  export const b2HexColor: Record<string, number>;

  export class b2WorldId {
    index1: number;
    revision: number;
  }

  export class b2BodyId {
    index1: number;
    world0: number;
    revision: number;
  }

  export class b2ShapeId {
    index1: number;
    world0: number;
    revision: number;
  }

  export class b2JointId {
    index1: number;
    world0: number;
    revision: number;
  }

  export class b2ChainId {
    index1: number;
    world0: number;
    revision: number;
  }

  export class b2Vec2 {
    x: number;
    y: number;
    constructor(x?: number, y?: number);
    copy(v: b2Vec2): b2Vec2;
    clone(): b2Vec2;
  }

  export class b2Rot {
    c: number;
    s: number;
    constructor(c?: number, s?: number);
    copy(r: b2Rot): b2Rot;
    clone(): b2Rot;
  }

  export class b2Transform {
    p: b2Vec2;
    q: b2Rot;
    constructor(p?: b2Vec2 | null, q?: b2Rot | null);
    static identity(): b2Transform;
    clone(): b2Transform;
    deepClone(): b2Transform;
  }

  export class b2AABB {
    lowerBoundX: number;
    lowerBoundY: number;
    upperBoundX: number;
    upperBoundY: number;
    constructor(lowerx?: number, lowery?: number, upperx?: number, uppery?: number);
  }

  export class b2Filter {
    categoryBits: number;
    maskBits: number;
    groupIndex: number;
  }

  export class b2QueryFilter {
    categoryBits: number;
    maskBits: number;
  }

  export class b2WorldDef {
    gravity: b2Vec2;
    restitutionThreshold: number;
    contactPushoutVelocity: number;
    hitEventThreshold: number;
    contactHertz: number;
    contactDampingRatio: number;
    jointHertz: number;
    jointDampingRatio: number;
    maximumLinearVelocity: number;
    enableSleep: boolean;
    enableContinuous: boolean;
  }

  export class b2BodyDef {
    type: number;
    position: b2Vec2;
    rotation: b2Rot;
    linearVelocity: b2Vec2;
    angularVelocity: number;
    linearDamping: number;
    angularDamping: number;
    gravityScale: number;
    sleepThreshold: number;
    userData: unknown;
    enableSleep: boolean;
    isAwake: boolean;
    fixedRotation: boolean;
    isBullet: boolean;
    isEnabled: boolean;
    allowFastRotation: boolean;
  }

  export class b2ShapeDef {
    userData: unknown;
    friction: number;
    restitution: number;
    density: number;
    filter: b2Filter;
    customColor: number;
    isSensor: boolean;
    enableSensorEvents: boolean;
    enableContactEvents: boolean;
    enableHitEvents: boolean;
    enablePreSolveEvents: boolean;
    forceContactCreation: boolean;
  }

  export class b2ChainDef {
    userData: unknown;
    points: b2Vec2[] | null;
    count: number;
    friction: number;
    restitution: number;
    filter: b2Filter;
    customColor: number;
    isLoop: boolean;
  }

  export class b2Circle {
    center: b2Vec2;
    radius: number;
  }

  export class b2Capsule {
    center1: b2Vec2;
    center2: b2Vec2;
    radius: number;
  }

  export class b2Polygon {
    vertices: b2Vec2[];
    normals: b2Vec2[];
    centroid: b2Vec2;
    radius: number;
    count: number;
  }

  export class b2RayResult {
    shapeId: b2ShapeId | null;
    point: b2Vec2;
    normal: b2Vec2;
    fraction: number;
    hit: boolean;
  }

  export class b2SensorBeginTouchEvent {
    sensorShapeId: b2ShapeId;
    visitorShapeId: b2ShapeId;
  }

  export class b2SensorEndTouchEvent {
    sensorShapeId: b2ShapeId;
    visitorShapeId: b2ShapeId;
  }

  export class b2SensorEvents {
    beginEvents: b2SensorBeginTouchEvent[];
    endEvents: b2SensorEndTouchEvent[];
    beginCount: number;
    endCount: number;
  }

  export class b2ContactBeginTouchEvent {
    shapeIdA: b2ShapeId;
    shapeIdB: b2ShapeId;
    manifold: unknown;
  }

  export class b2ContactEndTouchEvent {
    shapeIdA: b2ShapeId;
    shapeIdB: b2ShapeId;
  }

  export class b2ContactHitEvent {
    shapeIdA: b2ShapeId;
    shapeIdB: b2ShapeId;
    pointX: number;
    pointY: number;
    normalX: number;
    normalY: number;
    approachSpeed: number;
  }

  export class b2ContactEvents {
    beginEvents: b2ContactBeginTouchEvent[];
    endEvents: b2ContactEndTouchEvent[];
    hitEvents: b2ContactHitEvent[];
    beginCount: number;
    endCount: number;
    hitCount: number;
  }

  export class b2DistanceJointDef {
    bodyIdA: b2BodyId | null;
    bodyIdB: b2BodyId | null;
    localAnchorA: b2Vec2;
    localAnchorB: b2Vec2;
    length: number;
    enableSpring: boolean;
    hertz: number;
    dampingRatio: number;
    enableLimit: boolean;
    minLength: number;
    maxLength: number;
    enableMotor: boolean;
    maxMotorForce: number;
    motorSpeed: number;
    collideConnected: boolean;
    userData: unknown;
  }

  export class b2RevoluteJointDef {
    bodyIdA: b2BodyId | null;
    bodyIdB: b2BodyId | null;
    localAnchorA: b2Vec2;
    localAnchorB: b2Vec2;
    referenceAngle: number;
    enableSpring: boolean;
    hertz: number;
    dampingRatio: number;
    enableLimit: boolean;
    lowerAngle: number;
    upperAngle: number;
    enableMotor: boolean;
    maxMotorTorque: number;
    motorSpeed: number;
    drawSize: number;
    collideConnected: boolean;
    userData: unknown;
  }

  export class b2PrismaticJointDef {
    bodyIdA: b2BodyId | null;
    bodyIdB: b2BodyId | null;
    localAnchorA: b2Vec2;
    localAnchorB: b2Vec2;
    localAxisA: b2Vec2;
    referenceAngle: number;
    enableSpring: boolean;
    hertz: number;
    dampingRatio: number;
    enableLimit: boolean;
    lowerTranslation: number;
    upperTranslation: number;
    enableMotor: boolean;
    maxMotorForce: number;
    motorSpeed: number;
    collideConnected: boolean;
    userData: unknown;
  }

  export class b2WeldJointDef {
    bodyIdA: b2BodyId | null;
    bodyIdB: b2BodyId | null;
    localAnchorA: b2Vec2;
    localAnchorB: b2Vec2;
    referenceAngle: number;
    linearHertz: number;
    angularHertz: number;
    linearDampingRatio: number;
    angularDampingRatio: number;
    collideConnected: boolean;
    userData: unknown;
  }

  export class b2WheelJointDef {
    bodyIdA: b2BodyId | null;
    bodyIdB: b2BodyId | null;
    localAnchorA: b2Vec2;
    localAnchorB: b2Vec2;
    localAxisA: b2Vec2;
    enableSpring: boolean;
    hertz: number;
    dampingRatio: number;
    enableLimit: boolean;
    lowerTranslation: number;
    upperTranslation: number;
    enableMotor: boolean;
    maxMotorTorque: number;
    motorSpeed: number;
    collideConnected: boolean;
    userData: unknown;
  }

  export class b2MouseJointDef {
    bodyIdA: b2BodyId | null;
    bodyIdB: b2BodyId | null;
    target: b2Vec2;
    hertz: number;
    dampingRatio: number;
    maxForce: number;
    collideConnected: boolean;
    userData: unknown;
  }

  export class b2DebugDraw {
    DrawPolygon: ((xf: b2Transform, vertices: b2Vec2[], vertexCount: number, color: number, context: unknown) => void) | null;
    DrawSolidPolygon: ((xf: b2Transform, vertices: b2Vec2[], vertexCount: number, radius: number, color: number, context: unknown) => void) | null;
    DrawCircle: ((center: b2Vec2, radius: number, color: number, context: unknown) => void) | null;
    DrawSolidCircle: ((xf: b2Transform, radius: number, color: number, context: unknown) => void) | null;
    DrawCapsule: ((p1: b2Vec2, p2: b2Vec2, radius: number, color: number, context: unknown) => void) | null;
    DrawSolidCapsule: ((p1: b2Vec2, p2: b2Vec2, radius: number, color: number, context: unknown) => void) | null;
    DrawSegment: ((p1: b2Vec2, p2: b2Vec2, color: number, context: unknown) => void) | null;
    DrawTransform: ((xf: b2Transform, context: unknown) => void) | null;
    DrawPoint: ((x: number, y: number, size: number, color: number, context: unknown) => void) | null;
    DrawString: ((p: b2Vec2, s: string, context: unknown) => void) | null;
    SetPosition: ((x: number, y: number) => void) | null;
    drawingBounds: b2AABB;
    useDrawingBounds: boolean;
    positionOffset: b2Vec2;
    drawShapes: boolean;
    drawJoints: boolean;
    drawJointExtras: boolean;
    drawAABBs: boolean;
    drawMass: boolean;
    drawContacts: boolean;
    drawGraphColors: boolean;
    drawContactNormals: boolean;
    drawContactImpulses: boolean;
    drawFrictionImpulses: boolean;
    context: unknown;
  }

  export function B2_ID_EQUALS(id1: { index1: number; world0?: number; revision: number }, id2: { index1: number; world0?: number; revision: number }): boolean;
  export function B2_IS_NULL(id: { index1: number }): boolean;
  export function B2_IS_NON_NULL(id: { index1: number }): boolean;

  export function b2DefaultWorldDef(): b2WorldDef;
  export function b2DefaultBodyDef(): b2BodyDef;
  export function b2DefaultShapeDef(): b2ShapeDef;
  export function b2DefaultChainDef(): b2ChainDef;
  export function b2DefaultFilter(): b2Filter;
  export function b2DefaultQueryFilter(): b2QueryFilter;
  export function b2DefaultDistanceJointDef(): b2DistanceJointDef;
  export function b2DefaultRevoluteJointDef(): b2RevoluteJointDef;
  export function b2DefaultPrismaticJointDef(): b2PrismaticJointDef;
  export function b2DefaultWeldJointDef(): b2WeldJointDef;
  export function b2DefaultWheelJointDef(): b2WheelJointDef;
  export function b2DefaultMouseJointDef(): b2MouseJointDef;

  export function b2CreateWorldArray(): void;
  export function b2CreateWorld(def: b2WorldDef): b2WorldId;
  export function b2DestroyWorld(worldId: b2WorldId): void;
  export function b2World_IsValid(worldId: b2WorldId): boolean;
  export function b2World_Step(worldId: b2WorldId, timeStep: number, subStepCount: number): void;
  export function b2World_Draw(worldId: b2WorldId, draw: b2DebugDraw): void;
  export function b2World_SetGravity(worldId: b2WorldId, gravity: b2Vec2): void;
  export function b2World_GetGravity(worldId: b2WorldId): b2Vec2;
  export function b2World_GetSensorEvents(worldId: b2WorldId): b2SensorEvents;
  export function b2World_GetContactEvents(worldId: b2WorldId): b2ContactEvents;
  export function b2World_CastRay(
    worldId: b2WorldId,
    origin: b2Vec2,
    translation: b2Vec2,
    filter: b2QueryFilter,
    fcn: (shapeId: b2ShapeId, point: b2Vec2, normal: b2Vec2, fraction: number, context: unknown) => number,
    context: unknown,
  ): void;
  export function b2World_CastRayClosest(worldId: b2WorldId, origin: b2Vec2, translation: b2Vec2, filter: b2QueryFilter): b2RayResult;
  export function b2World_OverlapAABB(worldId: b2WorldId, aabb: b2AABB, filter: b2QueryFilter, fcn: (shapeId: b2ShapeId, context: unknown) => boolean, context: unknown): void;
  export function b2World_Explode(worldId: b2WorldId, position: b2Vec2, radius: number, magnitude: number): void;
  export function b2World_SetPreSolveCallback(worldId: b2WorldId, fcn: ((shapeIdA: b2ShapeId, shapeIdB: b2ShapeId, manifold: unknown, context: unknown) => boolean) | null, context: unknown): void;
  export function b2World_SetRestitutionThreshold(worldId: b2WorldId, value: number): void;
  export function b2World_SetHitEventThreshold(worldId: b2WorldId, value: number): void;

  export function b2CreateBody(worldId: b2WorldId, def: b2BodyDef): b2BodyId;
  export function b2DestroyBody(bodyId: b2BodyId): void;
  export function b2Body_IsValid(bodyId: b2BodyId): boolean;
  export function b2Body_GetPosition(bodyId: b2BodyId): b2Vec2;
  export function b2Body_GetRotation(bodyId: b2BodyId): b2Rot;
  export function b2Body_GetTransform(bodyId: b2BodyId): b2Transform;
  export function b2Body_SetTransform(bodyId: b2BodyId, position: b2Vec2, rotation: b2Rot): void;
  export function b2Body_GetLinearVelocity(bodyId: b2BodyId): b2Vec2;
  export function b2Body_SetLinearVelocity(bodyId: b2BodyId, linearVelocity: b2Vec2): void;
  export function b2Body_GetAngularVelocity(bodyId: b2BodyId): number;
  export function b2Body_SetAngularVelocity(bodyId: b2BodyId, angularVelocity: number): void;
  export function b2Body_ApplyForce(bodyId: b2BodyId, force: b2Vec2, point: b2Vec2, wake?: boolean): void;
  export function b2Body_ApplyForceToCenter(bodyId: b2BodyId, force: b2Vec2, wake?: boolean): void;
  export function b2Body_ApplyTorque(bodyId: b2BodyId, torque: number, wake?: boolean): void;
  export function b2Body_ApplyLinearImpulse(bodyId: b2BodyId, impulse: b2Vec2, point: b2Vec2, wake?: boolean): void;
  export function b2Body_ApplyLinearImpulseToCenter(bodyId: b2BodyId, impulse: b2Vec2, wake?: boolean): void;
  export function b2Body_ApplyAngularImpulse(bodyId: b2BodyId, impulse: number, wake?: boolean): void;
  export function b2Body_GetWorldPoint(bodyId: b2BodyId, localPoint: b2Vec2): b2Vec2;
  export function b2Body_GetMass(bodyId: b2BodyId): number;
  export function b2Body_SetAwake(bodyId: b2BodyId, awake: boolean): void;
  export function b2Body_SetLinearDamping(bodyId: b2BodyId, linearDamping: number): void;
  export function b2Body_GetLinearDamping(bodyId: b2BodyId): number;
  export function b2Body_SetAngularDamping(bodyId: b2BodyId, angularDamping: number): void;
  export function b2Body_SetGravityScale(bodyId: b2BodyId, gravityScale: number): void;
  export function b2Body_GetGravityScale(bodyId: b2BodyId): number;
  export function b2Body_SetAwake(bodyId: b2BodyId, awake: boolean): void;
  export function b2Body_IsAwake(bodyId: b2BodyId): boolean;
  export function b2Body_SetBullet(bodyId: b2BodyId, flag: boolean): void;
  export function b2Body_EnableHitEvents(bodyId: b2BodyId, flag: boolean): void;
  export function b2Body_SetUserData(bodyId: b2BodyId, userData: unknown): void;
  export function b2Body_GetUserData(bodyId: b2BodyId): unknown;

  export function b2CreateCircleShape(bodyId: b2BodyId, shapeDef: b2ShapeDef, circle: b2Circle): b2ShapeId;
  export function b2CreateCapsuleShape(bodyId: b2BodyId, shapeDef: b2ShapeDef, capsule: b2Capsule): b2ShapeId;
  export function b2CreatePolygonShape(bodyId: b2BodyId, shapeDef: b2ShapeDef, polygon: b2Polygon): b2ShapeId;
  export function b2CreateChain(bodyId: b2BodyId, chainDef: b2ChainDef): b2ChainId;
  export function b2DestroyChain(chainId: b2ChainId): void;
  export function b2Shape_IsValid(shapeId: b2ShapeId): boolean;
  export function b2Shape_GetBody(shapeId: b2ShapeId): b2BodyId;
  export function b2Shape_IsSensor(shapeId: b2ShapeId): boolean;
  export function b2Shape_RayCast(shapeId: b2ShapeId, origin: b2Vec2, translation: b2Vec2): {
    hit: boolean;
    point: b2Vec2;
    normal: b2Vec2;
    fraction: number;
  };
  export function b2Shape_SetFriction(shapeId: b2ShapeId, friction: number): void;
  export function b2Shape_GetFriction(shapeId: b2ShapeId): number;
  export function b2Shape_SetRestitution(shapeId: b2ShapeId, restitution: number): void;
  export function b2Shape_GetRestitution(shapeId: b2ShapeId): number;
  export function b2Shape_SetUserData(shapeId: b2ShapeId, userData: unknown): void;
  export function b2Shape_GetUserData(shapeId: b2ShapeId): unknown;

  export function b2MakeBox(halfWidth: number, halfHeight: number): b2Polygon;
  export function b2MakeRoundedBox(halfWidth: number, halfHeight: number, radius: number): b2Polygon;
  export function b2MakePolygon(hull: unknown, radius: number): b2Polygon;
  export function b2ComputeHull(points: b2Vec2[], count: number): unknown;
  export function b2TransformPoint(transform: b2Transform, p: b2Vec2): b2Vec2;
  export function b2Rot_GetAngle(q: b2Rot): number;
  export function b2MakeRot(radians: number): b2Rot;

  export function b2CreateDistanceJoint(worldId: b2WorldId, def: b2DistanceJointDef): b2JointId;
  export function b2CreatePrismaticJoint(worldId: b2WorldId, def: b2PrismaticJointDef): b2JointId;
  export function b2CreateRevoluteJoint(worldId: b2WorldId, def: b2RevoluteJointDef): b2JointId;
  export function b2CreateWeldJoint(worldId: b2WorldId, def: b2WeldJointDef): b2JointId;
  export function b2CreateWheelJoint(worldId: b2WorldId, def: b2WheelJointDef): b2JointId;
  export function b2CreateMouseJoint(worldId: b2WorldId, def: b2MouseJointDef): b2JointId;
  export function b2DestroyJoint(jointId: b2JointId): void;
  export function b2Joint_IsValid(jointId: b2JointId): boolean;

  export function b2DistanceJoint_SetLength(jointId: b2JointId, length: number): void;
  export function b2DistanceJoint_SetSpringHertz(jointId: b2JointId, hertz: number): void;
  export function b2DistanceJoint_SetSpringDampingRatio(jointId: b2JointId, dampingRatio: number): void;
  export function b2PrismaticJoint_SetMotorSpeed(jointId: b2JointId, motorSpeed: number): void;
  export function b2PrismaticJoint_EnableMotor(jointId: b2JointId, flag: boolean): void;
  export function b2RevoluteJoint_SetMotorSpeed(jointId: b2JointId, motorSpeed: number): void;
  export function b2RevoluteJoint_EnableMotor(jointId: b2JointId, flag: boolean): void;
  export function b2RevoluteJoint_GetAngle(jointId: b2JointId): number;
  export function b2WheelJoint_SetMotorSpeed(jointId: b2JointId, motorSpeed: number): void;
  export function b2WheelJoint_EnableMotor(jointId: b2JointId, flag: boolean): void;
  export function b2MouseJoint_SetTarget(jointId: b2JointId, target: b2Vec2): void;

  export function SetWorldScale(scale: number): void;
  export function GetWorldScale(): number;
  export function RotFromRad(radians: number): b2Rot;
}
