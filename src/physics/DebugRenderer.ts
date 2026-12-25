import Phaser from 'phaser';
import { b2DebugDraw, b2Rot, b2Transform, b2Vec2, b2World_Draw } from 'phaser-box2d';
import { BodySnapshot, PhysicsWorld } from './PhysicsWorld';
import { WORLD_SCALE, toScreenPos } from './coords';

export class Box2DDebugRenderer {
  private graphics: Phaser.GameObjects.Graphics;
  private drawDef: b2DebugDraw;

  constructor(scene: Phaser.Scene) {
    this.graphics = scene.add.graphics().setDepth(900);
    this.drawDef = this.createDrawDef();
  }

  setVisible(visible: boolean): void {
    this.graphics.setVisible(visible);
  }

  destroy(): void {
    this.graphics.destroy();
  }

  render(physics: PhysicsWorld, snapshots: BodySnapshot[], showVectors = true): void {
    if (!this.graphics.visible) return;
    this.graphics.clear();

    b2World_Draw(physics.worldId, this.drawDef);

    if (showVectors) {
      for (const b of snapshots) {
        if (b.kind === 'banner' || b.kind === 'screw') continue;
        // Velocity vector (cyan)
        const vMag = Math.hypot(b.vx, b.vy);
        if (vMag > 0.15) {
          this.drawArrow(b.x, b.y, b.x + b.vx * 14, b.y + b.vy * 14, 0x38bdf8, 2.2);
        }
      }
    }
  }

  private drawArrow(x1: number, y1: number, x2: number, y2: number, color: number, width: number): void {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 2) return;
    const ux = dx / len;
    const uy = dy / len;
    const head = Math.min(10, len * 0.35);

    this.graphics.lineStyle(width, color, 0.95);
    this.graphics.beginPath();
    this.graphics.moveTo(x1, y1);
    this.graphics.lineTo(x2, y2);
    this.graphics.lineTo(x2 - ux * head + uy * head * 0.55, y2 - uy * head - ux * head * 0.55);
    this.graphics.moveTo(x2, y2);
    this.graphics.lineTo(x2 - ux * head - uy * head * 0.55, y2 - uy * head + ux * head * 0.55);
    this.graphics.strokePath();
  }

  private createDrawDef(): b2DebugDraw {
    const g = this.graphics;
    const draw = new b2DebugDraw();
    draw.drawShapes = true;
    draw.drawJoints = true;
    draw.drawAABBs = false;
    draw.drawContacts = true;
    draw.drawContactNormals = true;
    draw.drawMass = false;

    const toScreen = (xf: b2Transform, v: b2Vec2): { x: number; y: number } => {
      const wx = xf.p.x + xf.q.c * v.x - xf.q.s * v.y;
      const wy = xf.p.y + xf.q.s * v.x + xf.q.c * v.y;
      return toScreenPos({ x: wx, y: wy });
    };

    draw.DrawPolygon = (xf, vertices, vertexCount, color) => {
      if (vertexCount < 2) return;
      g.lineStyle(1.5, color, 0.9);
      g.beginPath();
      const first = toScreen(xf, vertices[0]);
      g.moveTo(first.x, first.y);
      for (let i = 1; i < vertexCount; i++) {
        const pt = toScreen(xf, vertices[i]);
        g.lineTo(pt.x, pt.y);
      }
      g.closePath();
      g.strokePath();
    };

    draw.DrawSolidPolygon = (xf, vertices, vertexCount, _radius, color) => {
      if (vertexCount < 3) return;
      g.fillStyle(color, 0.16);
      g.lineStyle(1.6, color, 0.9);
      g.beginPath();
      const first = toScreen(xf, vertices[0]);
      g.moveTo(first.x, first.y);
      for (let i = 1; i < vertexCount; i++) {
        const pt = toScreen(xf, vertices[i]);
        g.lineTo(pt.x, pt.y);
      }
      g.closePath();
      g.fillPath();
      g.strokePath();
    };

    draw.DrawCircle = (center, radius, color) => {
      const c = toScreenPos(center);
      g.lineStyle(1.5, color, 0.9);
      g.strokeCircle(c.x, c.y, radius * WORLD_SCALE);
    };

    draw.DrawSolidCircle = (xf, radius, color) => {
      const c = toScreenPos(xf.p);
      const rPx = radius * WORLD_SCALE;
      g.fillStyle(color, 0.18);
      g.lineStyle(1.6, color, 0.9);
      g.fillCircle(c.x, c.y, rPx);
      g.strokeCircle(c.x, c.y, rPx);

      const rotEnd = toScreen(xf, new b2Vec2(radius, 0));
      g.beginPath();
      g.moveTo(c.x, c.y);
      g.lineTo(rotEnd.x, rotEnd.y);
      g.strokePath();
    };

    draw.DrawCapsule = (p1, p2, radius, color) => {
      this.drawCapsuleShape(p1, p2, radius, color, false);
    };

    draw.DrawSolidCapsule = (p1, p2, radius, color) => {
      this.drawCapsuleShape(p1, p2, radius, color, true);
    };

    draw.DrawSegment = (p1, p2, color) => {
      const s1 = toScreenPos(p1);
      const s2 = toScreenPos(p2);
      g.lineStyle(2, color, 0.95);
      g.beginPath();
      g.moveTo(s1.x, s1.y);
      g.lineTo(s2.x, s2.y);
      g.strokePath();
    };

    draw.DrawTransform = (xf) => {
      const c = toScreenPos(xf.p);
      const q: b2Rot = xf.q;
      const axisLen = 0.5;
      const xEnd = toScreenPos({ x: xf.p.x + q.c * axisLen, y: xf.p.y + q.s * axisLen });
      const yEnd = toScreenPos({ x: xf.p.x - q.s * axisLen, y: xf.p.y + q.c * axisLen });
      g.lineStyle(2, 0xff4444, 1);
      g.lineBetween(c.x, c.y, xEnd.x, xEnd.y);
      g.lineStyle(2, 0x44ff44, 1);
      g.lineBetween(c.x, c.y, yEnd.x, yEnd.y);
    };

    draw.DrawPoint = (x, y, size, color) => {
      const pt = toScreenPos({ x, y });
      g.fillStyle(color, 0.95);
      g.fillCircle(pt.x, pt.y, Math.max(2, size * 0.5));
    };

    draw.DrawString = () => {};
    draw.SetPosition = () => {};

    return draw;
  }

  private drawCapsuleShape(p1: b2Vec2, p2: b2Vec2, radius: number, color: number, solid: boolean): void {
    const s1 = toScreenPos(p1);
    const s2 = toScreenPos(p2);
    const r = radius * WORLD_SCALE;
    const dx = s2.x - s1.x;
    const dy = s2.y - s1.y;
    const len = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);

    const g = this.graphics;
    if (solid) {
      g.fillStyle(color, 0.18);
      g.fillCircle(s1.x, s1.y, r);
      g.fillCircle(s2.x, s2.y, r);
    }
    g.lineStyle(1.6, color, 0.9);
    g.strokeCircle(s1.x, s1.y, r);
    g.strokeCircle(s2.x, s2.y, r);
    if (len > 0.5) {
      const nx = -Math.sin(angle) * r;
      const ny = Math.cos(angle) * r;
      g.lineBetween(s1.x + nx, s1.y + ny, s2.x + nx, s2.y + ny);
      g.lineBetween(s1.x - nx, s1.y - ny, s2.x - nx, s2.y - ny);
    }
  }
}
