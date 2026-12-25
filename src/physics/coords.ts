import { b2Rot, b2Vec2 } from 'phaser-box2d';

export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;
export const WORLD_SCALE = 30;

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

/**
 * Converts Phaser screen coordinates (+X right, +Y down, pixels)
 * to Box2D v3 world coordinates (+X right, +Y up, meters).
 */
export function toWorldPos(px: number, py: number): b2Vec2 {
  return new b2Vec2(px / WORLD_SCALE, -py / WORLD_SCALE);
}

/**
 * Converts Box2D v3 world position (meters, +Y up)
 * to Phaser screen coordinates (pixels, +Y down).
 */
export function toScreenPos(v: { x: number; y: number }): { x: number; y: number } {
  return {
    x: v.x * WORLD_SCALE,
    y: -v.y * WORLD_SCALE,
  };
}

/**
 * Converts a vector in screen directions (+X right, +Y down)
 * into Box2D world directions (+X right, +Y up).
 */
export function toWorldVec(vx: number, vy: number): b2Vec2 {
  return new b2Vec2(vx, -vy);
}

export function toScreenVec(v: { x: number; y: number }): { x: number; y: number } {
  return {
    x: v.x,
    y: -v.y,
  };
}

export function toWorldSize(px: number): number {
  return px / WORLD_SCALE;
}

export function toScreenSize(meters: number): number {
  return meters * WORLD_SCALE;
}

/**
 * Converts clockwise screen rotation (radians) to Box2D v3 b2Rot.
 */
export function toWorldRot(screenAngleRad: number): b2Rot {
  return new b2Rot(Math.cos(-screenAngleRad), Math.sin(-screenAngleRad));
}

/**
 * Converts Box2D v3 b2Rot to clockwise screen rotation (radians).
 */
export function toScreenAngle(rot: { c: number; s: number }): number {
  return -Math.atan2(rot.s, rot.c);
}
