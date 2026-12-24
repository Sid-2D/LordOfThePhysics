import Phaser from 'phaser';
import { GAME_HEIGHT } from '../physics/coords';

/**
 * Real-world physics apparatus that dress up the empty parts of the main menu:
 * a swinging pendulum and a bobbing spring-mass on the sides (desktop), and a Newton's cradle
 * plus a crate on a ramp with force arrows along the floor (also visible on an upright phone).
 * They are drawn behind the menu and are not physics bodies.
 */

const INK = 0x0d0808;
const BRASS = 0xe8c46a;
const BRASS_DARK = 0x9c7f3c;
const STEEL = 0xbfb6b0;
const STEEL_DARK = 0x6f6764;
const WOOD = 0x8a5a3c;
const WOOD_DARK = 0x5c3a26;
const CREAM = 0xe8dcc0;
const ROSE = 0xe0707f;
const GREEN = 0x8fb07e;
const LABEL = { fontFamily: 'Share Tech Mono, monospace', fontSize: '13px', color: '#a88e86' };

const FLOOR = GAME_HEIGHT - 17;

export function addMenuProps(scene: Phaser.Scene): void {
  const statics = scene.add.graphics();
  const moving = scene.add.graphics();

  // ---- Pendulum (left) ----
  const pend = { x: 150, y: 52, len: 300, amp: 0.34, period: 2.6 };
  drawCeilingBracket(statics, pend.x, pend.y);
  // protractor arc behind the swing
  statics.lineStyle(1.5, CREAM, 0.22);
  statics.beginPath();
  statics.arc(pend.x, pend.y, pend.len, Math.PI / 2 - pend.amp - 0.05, Math.PI / 2 + pend.amp + 0.05);
  statics.strokePath();
  for (let a = -pend.amp; a <= pend.amp + 1e-6; a += pend.amp / 4) {
    const r0 = pend.len - 6;
    const r1 = pend.len + 6;
    statics.lineBetween(
      pend.x + Math.sin(a) * r0,
      pend.y + Math.cos(a) * r0,
      pend.x + Math.sin(a) * r1,
      pend.y + Math.cos(a) * r1,
    );
  }
  statics.lineStyle(1, CREAM, 0.18);
  statics.lineBetween(pend.x, pend.y, pend.x, pend.y + pend.len + 14);
  scene.add.text(pend.x, pend.y + pend.len + 40, 'T = 2π√(L/g)', LABEL).setOrigin(0.5);

  // ---- Spring and mass (right) ----
  const spring = { x: 1130, y: 52, rest: 190, amp: 38, period: 1.7 };
  drawCeilingBracket(statics, spring.x, spring.y);
  // ruler next to the spring
  const rulerX = spring.x + 62;
  statics.fillStyle(0x372f2f, 1);
  statics.fillRect(rulerX - 7, spring.y + 30, 14, 300);
  statics.lineStyle(2, INK, 1);
  statics.strokeRect(rulerX - 7, spring.y + 30, 14, 300);
  statics.lineStyle(1, CREAM, 0.6);
  for (let i = 0; i <= 30; i++) {
    const y = spring.y + 30 + i * 10;
    statics.lineBetween(rulerX - 7, y, rulerX - (i % 5 === 0 ? 0 : 3), y);
  }
  scene.add.text(spring.x, spring.y + 370, 'F = −kx', LABEL).setOrigin(0.5);

  // ---- Newton's cradle (bottom left of the buttons) ----
  const cradle = { x: 430, w: 210, top: FLOOR - 118, len: 72, r: 13, n: 5, period: 1.3 };
  drawCradleFrame(statics, cradle.x, cradle.w, cradle.top);

  // ---- Ramp with a crate (bottom right of the buttons) ----
  drawRamp(statics, 700, FLOOR, 270, 0.42);

  scene.events.on(Phaser.Scenes.Events.UPDATE, (time: number) => {
    const t = time / 1000;
    moving.clear();

    // pendulum
    const a = pend.amp * Math.sin((2 * Math.PI * t) / pend.period);
    const bx = pend.x + Math.sin(a) * pend.len;
    const by = pend.y + Math.cos(a) * pend.len;
    moving.lineStyle(2, CREAM, 0.75);
    moving.lineBetween(pend.x, pend.y, bx, by);
    drawBall(moving, bx, by, 24, BRASS, BRASS_DARK);

    // spring-mass
    const stretch = spring.rest + spring.amp * Math.sin((2 * Math.PI * t) / spring.period);
    drawCoil(moving, spring.x, spring.y, stretch);
    const mTop = spring.y + stretch;
    moving.fillStyle(0x000000, 0.35);
    moving.fillRoundedRect(spring.x - 30 + 3, mTop + 4, 60, 48, 4);
    moving.fillStyle(STEEL_DARK, 1);
    moving.fillRoundedRect(spring.x - 30, mTop, 60, 48, 4);
    moving.fillStyle(0xffffff, 0.12);
    moving.fillRect(spring.x - 27, mTop + 3, 54, 16);
    moving.lineStyle(3, INK, 1);
    moving.strokeRoundedRect(spring.x - 30, mTop, 60, 48, 4);
    moving.lineStyle(2, CREAM, 0.8);
    moving.lineBetween(spring.x, mTop - 6, spring.x, mTop);
    // pointer on the ruler
    moving.fillStyle(ROSE, 1);
    moving.fillTriangle(rulerX - 9, mTop + 24, rulerX - 18, mTop + 19, rulerX - 18, mTop + 29);

    // Newton's cradle: the end balls take turns swinging out
    const phase = Math.sin((2 * Math.PI * t) / cradle.period);
    const swing = 0.55;
    const spacing = cradle.r * 2;
    const first = cradle.x - ((cradle.n - 1) * spacing) / 2;
    for (let i = 0; i < cradle.n; i++) {
      let ang = 0;
      if (i === 0 && phase < 0) ang = phase * swing;
      if (i === cradle.n - 1 && phase > 0) ang = phase * swing;
      const px = first + i * spacing;
      const ballX = px + Math.sin(ang) * cradle.len;
      const ballY = cradle.top + 10 + Math.cos(ang) * cradle.len;
      moving.lineStyle(1.5, CREAM, 0.6);
      moving.lineBetween(px - 9, cradle.top + 10, ballX, ballY);
      moving.lineBetween(px + 9, cradle.top + 10, ballX, ballY);
      drawBall(moving, ballX, ballY, cradle.r, STEEL, STEEL_DARK);
    }
  });
}

function drawCeilingBracket(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
  g.fillStyle(0x372f2f, 1);
  g.fillRect(x - 34, y - 40, 68, 30);
  g.lineStyle(3, INK, 1);
  g.strokeRect(x - 34, y - 40, 68, 30);
  g.lineStyle(2, STEEL_DARK, 1);
  g.lineBetween(x, y - 10, x, y);
  g.fillStyle(STEEL, 1);
  g.fillCircle(x, y, 5);
  g.lineStyle(2, INK, 1);
  g.strokeCircle(x, y, 5);
}

function drawBall(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, fill: number, dark: number): void {
  g.fillStyle(0x000000, 0.3);
  g.fillCircle(x + 3, y + 4, r);
  g.fillStyle(dark, 1);
  g.fillCircle(x, y, r);
  g.fillStyle(fill, 1);
  g.fillCircle(x - r * 0.12, y - r * 0.12, r * 0.82);
  g.fillStyle(0xffffff, 0.45);
  g.fillCircle(x - r * 0.35, y - r * 0.38, r * 0.22);
  g.lineStyle(2.5, INK, 1);
  g.strokeCircle(x, y, r);
}

function drawCoil(g: Phaser.GameObjects.Graphics, x: number, top: number, length: number): void {
  const turns = 11;
  const lead = 12;
  const coilLen = length - lead * 2;
  const pts: Phaser.Types.Math.Vector2Like[] = [{ x, y: top }, { x, y: top + lead }];
  for (let i = 0; i < turns * 2; i++) {
    pts.push({ x: x + (i % 2 === 0 ? -16 : 16), y: top + lead + (coilLen * (i + 0.5)) / (turns * 2) });
  }
  pts.push({ x, y: top + length - lead }, { x, y: top + length });
  g.lineStyle(5, INK, 1);
  g.strokePoints(pts);
  g.lineStyle(2.5, STEEL, 1);
  g.strokePoints(pts);
}

function drawCradleFrame(g: Phaser.GameObjects.Graphics, cx: number, w: number, top: number): void {
  const left = cx - w / 2;
  const right = cx + w / 2;
  // base
  g.fillStyle(0x000000, 0.3);
  g.fillRoundedRect(left - 14 + 3, FLOOR - 14 + 4, w + 28, 14, 3);
  g.fillStyle(WOOD, 1);
  g.fillRoundedRect(left - 14, FLOOR - 14, w + 28, 14, 3);
  g.lineStyle(3, INK, 1);
  g.strokeRoundedRect(left - 14, FLOOR - 14, w + 28, 14, 3);
  // posts and top bar
  for (const x of [left, right]) {
    g.lineStyle(7, INK, 1);
    g.lineBetween(x, FLOOR - 14, x, top);
    g.lineStyle(3, STEEL, 1);
    g.lineBetween(x, FLOOR - 14, x, top);
  }
  g.lineStyle(7, INK, 1);
  g.lineBetween(left - 3, top + 10, right + 3, top + 10);
  g.lineStyle(3, STEEL, 1);
  g.lineBetween(left - 3, top + 10, right + 3, top + 10);
}

function drawRamp(g: Phaser.GameObjects.Graphics, left: number, floor: number, w: number, angle: number): void {
  const h = Math.tan(angle) * w;
  const right = left + w;
  // wedge
  g.fillStyle(0x000000, 0.3);
  g.fillTriangle(left + 4, floor + 2, right + 4, floor + 2, right + 4, floor - h + 2);
  g.fillStyle(WOOD, 1);
  g.fillTriangle(left, floor, right, floor, right, floor - h);
  g.fillStyle(WOOD_DARK, 1);
  g.fillTriangle(left + w * 0.45, floor, right, floor, right, floor - h * 0.55);
  g.lineStyle(3, INK, 1);
  g.strokeTriangle(left, floor, right, floor, right, floor - h);
  // angle mark
  g.lineStyle(1.5, CREAM, 0.7);
  g.beginPath();
  g.arc(left, floor, 46, -angle, 0);
  g.strokePath();

  // crate resting on the slope, rotated to match it
  const s = 48;
  const along = w * 0.5;
  const cxBase = left + Math.cos(angle) * along;
  const cyBase = floor - Math.sin(angle) * along;
  const nx = -Math.sin(angle);
  const ny = -Math.cos(angle);
  const cx = cxBase + nx * (s / 2);
  const cy = cyBase + ny * (s / 2);
  const corners = [
    [-s / 2, -s / 2],
    [s / 2, -s / 2],
    [s / 2, s / 2],
    [-s / 2, s / 2],
  ].map(([dx, dy]) => ({
    x: cx + dx * Math.cos(-angle) - dy * Math.sin(-angle),
    y: cy + dx * Math.sin(-angle) + dy * Math.cos(-angle),
  }));
  g.fillStyle(0xb07a4c, 1);
  g.fillPoints(corners, true);
  g.lineStyle(3, INK, 1);
  g.strokePoints(corners, true);
  g.lineStyle(2, WOOD_DARK, 1);
  g.lineBetween(corners[0].x, corners[0].y, corners[2].x, corners[2].y);
  g.lineBetween(corners[1].x, corners[1].y, corners[3].x, corners[3].y);

  // force arrows: gravity, normal, friction
  arrow(g, cx, cy, cx, cy + 70, ROSE);
  arrow(g, cx, cy, cx + nx * 62, cy + ny * 62, GREEN);
  arrow(g, cx, cy, cx + Math.cos(angle) * 58, cy - Math.sin(angle) * 58, BRASS);
}

function arrow(g: Phaser.GameObjects.Graphics, x1: number, y1: number, x2: number, y2: number, color: number): void {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const head = 10;
  g.lineStyle(5, INK, 1);
  g.lineBetween(x1, y1, x2, y2);
  g.lineStyle(2.5, color, 1);
  g.lineBetween(x1, y1, x2, y2);
  const p1 = { x: x2 + Math.cos(a + 2.6) * head, y: y2 + Math.sin(a + 2.6) * head };
  const p2 = { x: x2 + Math.cos(a - 2.6) * head, y: y2 + Math.sin(a - 2.6) * head };
  g.fillStyle(color, 1);
  g.fillTriangle(x2, y2, p1.x, p1.y, p2.x, p2.y);
  g.lineStyle(1.5, INK, 1);
  g.strokeTriangle(x2, y2, p1.x, p1.y, p2.x, p2.y);
}
