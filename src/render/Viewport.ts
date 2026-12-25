import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../physics/coords';

/**
 * Every level is laid out on a 1280x720 world. On a phone held upright the game canvas is a
 * square 720x720 view of that world (see main.ts), so the level is drawn ~1.8x larger than a
 * letterboxed 16:9 strip. The camera then shows part of the level and pans across it:
 * it follows the main body, the player can drag to look around, and arrows at the edge point
 * to off-screen TARGET / DANGER zones.
 *
 * On landscape screens the view is the full 1280 width and nothing moves.
 */
export const PORTRAIT_VIEW_WIDTH = 720;

export function isPortraitPhone(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(orientation: portrait) and (max-width: 900px)').matches;
}

export function viewWidthForScreen(): number {
  return isPortraitPhone() ? PORTRAIT_VIEW_WIDTH : GAME_WIDTH;
}

export interface EdgeMarker {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  danger: boolean;
}

export class ViewportController {
  private scene: Phaser.Scene;
  private cam: Phaser.Cameras.Scene2D.Camera;
  private manualUntil = 0;
  private panPointerId: number | null = null;
  private lastPanX = 0;
  private edgeGfx: Phaser.GameObjects.Graphics;
  private edgeTexts: Phaser.GameObjects.Text[] = [];
  private readonly onResize = (): void => this.fit();

  constructor(scene: Phaser.Scene, focusX = GAME_WIDTH / 2) {
    this.scene = scene;
    this.cam = scene.cameras.main;
    this.cam.setBounds(0, 0, GAME_WIDTH, GAME_HEIGHT);
    this.edgeGfx = scene.add.graphics().setScrollFactor(0).setDepth(70);
    this.fit();
    this.snapTo(focusX);

    scene.scale.on(Phaser.Scale.Events.RESIZE, this.onResize);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.scale.off(Phaser.Scale.Events.RESIZE, this.onResize);
    });
  }

  get viewWidth(): number {
    return this.scene.scale.gameSize.width;
  }

  get pans(): boolean {
    return this.viewWidth < GAME_WIDTH - 1;
  }

  private fit(): void {
    this.cam.setSize(this.viewWidth, GAME_HEIGHT);
    if (!this.pans) this.cam.setScroll(0, 0);
  }

  private clampScroll(x: number): number {
    return Phaser.Math.Clamp(x, 0, Math.max(0, GAME_WIDTH - this.viewWidth));
  }

  snapTo(worldX: number): void {
    this.cam.setScroll(this.clampScroll(worldX - this.viewWidth / 2), 0);
  }

  /** Smoothly keep `worldX` (plus a little look-ahead) in view, unless the player is looking around. */
  follow(worldX: number, vx: number, deltaSec: number): void {
    if (!this.pans || this.scene.time.now < this.manualUntil || this.panPointerId !== null) return;
    const lookAhead = Phaser.Math.Clamp(vx * 0.35, -140, 140);
    const desired = this.clampScroll(worldX + lookAhead - this.viewWidth / 2);
    const t = Math.min(1, deltaSec * 4);
    this.cam.scrollX += (desired - this.cam.scrollX) * t;
  }

  /** Start a drag-to-look pan (call from pointerdown when nothing else used the pointer). */
  beginPan(ptr: Phaser.Input.Pointer): void {
    if (!this.pans) return;
    this.panPointerId = ptr.id;
    this.lastPanX = ptr.x;
  }

  movePan(ptr: Phaser.Input.Pointer): void {
    if (this.panPointerId !== ptr.id) return;
    const dx = ptr.x - this.lastPanX;
    this.lastPanX = ptr.x;
    this.cam.scrollX = this.clampScroll(this.cam.scrollX - dx);
    this.manualUntil = this.scene.time.now + 2500;
  }

  endPan(ptr: Phaser.Input.Pointer): void {
    if (this.panPointerId === ptr.id) this.panPointerId = null;
  }

  /** Draw arrows on the view edge for zones that are currently off-screen. */
  drawEdgeMarkers(markers: EdgeMarker[]): void {
    const g = this.edgeGfx;
    g.clear();
    let used = 0;
    if (this.pans) {
      const left = this.cam.scrollX;
      const right = left + this.viewWidth;
      for (const m of markers) {
        const offLeft = m.x + m.w / 2 < left;
        const offRight = m.x - m.w / 2 > right;
        if (!offLeft && !offRight) continue;
        const y = Phaser.Math.Clamp(m.y, 60, GAME_HEIGHT - 60);
        const x = offLeft ? 22 : this.viewWidth - 22;
        const dir = offLeft ? -1 : 1;
        const fill = m.danger ? 0x6e1a2a : 0x372f2f;
        const edge = m.danger ? 0xe0707f : 0xe8dcc0;
        g.fillStyle(fill, 0.92);
        g.lineStyle(3, 0x0d0808, 1);
        g.fillTriangle(x + dir * 16, y, x - dir * 12, y - 22, x - dir * 12, y + 22);
        g.strokeTriangle(x + dir * 16, y, x - dir * 12, y - 22, x - dir * 12, y + 22);
        g.lineStyle(2, edge, 1);
        g.lineBetween(x - dir * 8, y - 14, x + dir * 10, y);
        g.lineBetween(x + dir * 10, y, x - dir * 8, y + 14);

        let t = this.edgeTexts[used];
        if (!t) {
          t = this.scene.add
            .text(0, 0, '', { fontFamily: 'Share Tech Mono, monospace', fontSize: '20px', color: '#e8dcc0' })
            .setScrollFactor(0)
            .setDepth(71)
            .setShadow(0, 2, '#000000', 4, false, true);
          this.edgeTexts.push(t);
        }
        t.setText(m.label.toLowerCase());
        t.setColor(m.danger ? '#f1b8bf' : '#e8dcc0');
        t.setOrigin(offLeft ? 0 : 1, 0.5);
        t.setPosition(offLeft ? x + 22 : x - 22, y);
        t.setVisible(true);
        used++;
      }
    }
    for (let i = used; i < this.edgeTexts.length; i++) this.edgeTexts[i].setVisible(false);
  }
}
