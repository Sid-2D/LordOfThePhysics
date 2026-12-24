export type ActorKind =
  | 'goodBox'
  | 'badBox'
  | 'goodBall'
  | 'badBall'
  | 'goodCapsule'
  | 'decoyBall'
  | 'crate';

export type ActorRole = 'good' | 'bad' | 'neutral';

export type WinCondition =
  | 'good_rest_in_target'
  | 'bad_stopped_before_target'
  | 'hybrid_good_target_and_bad_stopped';

export interface SliderRange {
  min: number;
  max: number;
  initial: number;
  step?: number;
}

export interface ControlsSpec {
  friction?: SliderRange;
  restitution?: SliderRange;
  gravityX?: SliderRange;
  gravityY?: SliderRange;
  damping?: SliderRange;
  gravityScale?: SliderRange;
  torque?: { strength: number; label?: string };
  motorToggle?: { triggerTag: string; label: string };
  explodeButton?: { label: string };
  allowPausePlan?: boolean;
}

export interface ActorSpec {
  id: string;
  kind: ActorKind;
  role: ActorRole;
  x: number;
  y: number;
  width?: number;
  height?: number;
  radius?: number;
  angleDeg?: number;
  density?: number;
  friction?: number;
  restitution?: number;
  gravityScale?: number;
  linearDamping?: number;
  angularDamping?: number;
  isBullet?: boolean;
  fixedRotation?: boolean;
  controllable?: boolean;
  initialImpulse?: { x: number; y: number; offsetX?: number; offsetY?: number };
  initialVelocity?: { x: number; y: number };
  initialAngularVelocity?: number;
}

export interface PlatformSpec {
  id?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  angleDeg?: number;
  friction?: number;
  restitution?: number;
  oneWay?: boolean;
  conveyorSpeed?: number; // px/s tangential drive speed (+ right, - left)
  style?: 'ground' | 'steel' | 'ice' | 'rubber' | 'wood' | 'conveyor' | 'targetPad';
}

export interface ChainSpec {
  id?: string;
  points: Array<{ x: number; y: number }>;
  friction?: number;
  restitution?: number;
  closed?: boolean;
  style?: 'terrain' | 'track';
}

export interface HingeSpec {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  anchorOffsetX?: number;
  anchorOffsetY?: number;
  angleDeg?: number;
  density?: number;
  friction?: number;
  restitution?: number;
  enableMotor?: boolean;
  motorSpeed?: number;
  maxMotorTorque?: number;
  enableLimit?: boolean;
  lowerAngleDeg?: number;
  upperAngleDeg?: number;
  enableSpring?: boolean;
  springHertz?: number;
  springDampingRatio?: number;
  style?: 'plank' | 'blade' | 'gate' | 'flipper' | 'seesaw';
  triggerTag?: string;
  triggeredMotorSpeed?: number;
}

export interface PistonSpec {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  axisX: number;
  axisY: number;
  lowerTranslationPx: number;
  upperTranslationPx: number;
  enableMotor?: boolean;
  motorSpeed?: number; // m/s
  maxMotorForce?: number;
  enableSpring?: boolean;
  springHertz?: number;
  springDampingRatio?: number;
  friction?: number;
  restitution?: number;
  triggerTag?: string;
  triggeredMotorSpeed?: number;
}

export interface SpringBridgeSpec {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  segments: number;
  thickness?: number;
  hertz?: number;
  dampingRatio?: number;
  friction?: number;
  restitution?: number;
}

export interface WheelCartSpec {
  id: string;
  x: number;
  y: number;
  chassisW: number;
  chassisH: number;
  wheelRadius: number;
  wheelOffsetX: number;
  wheelOffsetY: number;
  suspensionHertz?: number;
  suspensionDampingRatio?: number;
  enableMotor?: boolean;
  motorSpeed?: number;
  maxMotorTorque?: number;
  friction?: number;
  restitution?: number;
  role: ActorRole;
  controllable?: boolean;
}

export interface BreakableSpec {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  angleDeg?: number;
  breakSpeedThreshold: number;
  material: 'glass' | 'crate';
  friction?: number;
  restitution?: number;
  dynamic?: boolean;
}

export interface BombSpec {
  id: string;
  x: number;
  y: number;
  radiusPx: number;
  magnitude: number;
  triggerMode: 'button' | 'contact';
}

export interface SensorZoneSpec {
  id: string;
  kind:
    | 'target'
    | 'badTarget'
    | 'hazard'
    | 'antigravity'
    | 'zeroG'
    | 'heavyG'
    | 'wind'
    | 'boost'
    | 'pressurePlate';
  x: number;
  y: number;
  w: number;
  h: number;
  angleDeg?: number;
  forceX?: number;
  forceY?: number;
  gravityScale?: number;
  triggerTag?: string;
  label?: string;
}

export interface LaserSpec {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  triggerTag: string;
  label?: string;
}

export interface LevelDefinition {
  id: string;
  number: number;
  chapter: number;
  chapterName: string;
  title: string;
  subtitle: string;
  objectiveText: string;
  hint: string;
  newFeatureTag?: string;
  parTime: number;
  skyTop?: string;
  skyBottom?: string;
  bannerText: string;
  bannerX?: number;
  bannerY?: number;
  winCondition: WinCondition;
  controls: ControlsSpec;
  actors: ActorSpec[];
  platforms: PlatformSpec[];
  chains?: ChainSpec[];
  hinges?: HingeSpec[];
  pistons?: PistonSpec[];
  springBridges?: SpringBridgeSpec[];
  carts?: WheelCartSpec[];
  breakables?: BreakableSpec[];
  bombs?: BombSpec[];
  zones: SensorZoneSpec[];
  lasers?: LaserSpec[];
  enclosed?: {
    left?: boolean;
    right?: boolean;
    ceiling?: boolean;
    floor?: boolean;
  };
  timedEvents?: Array<{
    id: string;
    triggerOnActorYBelow?: { actorId: string; yPx: number };
    durationMs: number;
    duringGravity?: { x: number; y: number };
    duringTorque?: number;
    afterGravity?: { x: number; y: number };
    afterAngularVelocity?: number;
  }>;
}
