import Phaser from 'phaser';
import { b2World_Explode } from 'phaser-box2d';
import { SoundEngine } from '../audio/SoundEngine';
import { ActorKind, LevelDefinition } from '../levels/types';
import { Box2DDebugRenderer } from '../physics/DebugRenderer';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { toWorldPos, toWorldSize } from '../physics/coords';
import { SceneArtLayer } from '../render/ProceduralArt';
import { ViewportController } from '../render/Viewport';

const SANDBOX_BASE_LEVEL: LevelDefinition = {
  id: 'sandbox',
  number: 0,
  chapter: 0,
  chapterName: 'Sandbox',
  title: 'Physics Sandbox',
  subtitle: 'Experiment freely with Box2D v3',
  objectiveText: 'Drag bodies with mouse or click empty space to spawn the selected tool!',
  hint: 'Switch spawn tools in the top bar and drag bodies using b2MouseJoint!',
  parTime: 999,
  skyTop: '#0e1e2b',
  skyBottom: '#1c3648',
  bannerText: 'BOX2D v3 LAB',
  bannerX: 1090,
  bannerY: 112,
  winCondition: 'good_rest_in_target',
  controls: {
    friction: { min: 0, max: 1.5, initial: 0.45, step: 0.02 },
    restitution: { min: 0, max: 1.0, initial: 0.35, step: 0.02 },
    gravityX: { min: -12, max: 12, initial: 0, step: 0.5 },
    gravityY: { min: -12, max: 14, initial: 10, step: 0.5 },
    damping: { min: 0, max: 3.0, initial: 0.05, step: 0.05 },
    allowPausePlan: true,
  },
  enclosed: { left: true, right: true, ceiling: true, floor: false },
  actors: [
    { id: 'sb-box-1', kind: 'goodBox', role: 'good', x: 260, y: 240, width: 96, height: 64, friction: 0.45, restitution: 0.35 },
    { id: 'sb-ball-1', kind: 'goodBall', role: 'good', x: 460, y: 200, radius: 38, friction: 0.45, restitution: 0.65 },
    { id: 'sb-cap-1', kind: 'goodCapsule', role: 'good', x: 840, y: 210, width: 100, radius: 22, friction: 0.45, restitution: 0.4 },
  ],
  platforms: [
    { x: 640, y: 555, w: 1240, h: 28, friction: 0.6, style: 'ground' },
    { x: 240, y: 420, w: 280, h: 20, angleDeg: 10, style: 'steel' },
    { x: 1030, y: 400, w: 280, h: 20, angleDeg: -10, style: 'rubber', restitution: 0.8 },
  ],
  springBridges: [
    { id: 'sb-bridge', x1: 420, y1: 440, x2: 860, y2: 440, segments: 6, hertz: 5.0, dampingRatio: 0.25 },
  ],
  hinges: [
    { id: 'sb-spin', x: 640, y: 280, w: 190, h: 16, enableMotor: true, motorSpeed: 2.0, maxMotorTorque: 260, style: 'blade' },
  ],
  zones: [
    { id: 'sb-anti', kind: 'antigravity', x: 640, y: 480, w: 170, h: 120, gravityScale: -1.1, label: 'ANTI-G' },
  ],
};

type SpawnTool = 'grab' | 'goodBox' | 'goodBall' | 'goodCapsule' | 'badBox' | 'crate' | 'explode';

export class SandboxScene extends Phaser.Scene {
  private physicsWorld!: PhysicsWorld;
  private artLayer!: SceneArtLayer;
  private viewport!: ViewportController;
  private debugRenderer!: Box2DDebugRenderer;
  private activeTool: SpawnTool = 'grab';
  private debugOn = false;
  private spawnCounter = 0;
  private dragging = false;

  constructor() {
    super('SandboxScene');
  }

  create(): void {
    this.spawnCounter = 0;
    this.activeTool = 'grab';
    this.dragging = false;

    this.physicsWorld = new PhysicsWorld(SANDBOX_BASE_LEVEL);
    this.artLayer = new SceneArtLayer(this, SANDBOX_BASE_LEVEL);
    this.viewport = new ViewportController(this, SANDBOX_BASE_LEVEL.actors.find((a) => a.role === 'good')?.x ?? 640);
    this.debugRenderer = new Box2DDebugRenderer(this);
    this.debugRenderer.setVisible(this.debugOn);

    this.renderDomHud();
    this.bindPointer();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      const root = document.getElementById('hud-root');
      if (root) root.innerHTML = '';
      this.debugRenderer.destroy();
      this.physicsWorld.destroy();
    });
  }

  private bindPointer(): void {
    this.input.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
      if (ptr.y > 610 || ptr.y < 65) return;
      if (this.activeTool === 'grab') {
        this.dragging = this.physicsWorld.startDrag(ptr.worldX, ptr.worldY);
        if (!this.dragging) this.viewport.beginPan(ptr);
      } else if (this.activeTool === 'explode') {
        b2World_Explode(this.physicsWorld.worldId, toWorldPos(ptr.worldX, ptr.worldY), toWorldSize(240), 70);
        SoundEngine.playExplosion();
        this.artLayer.addExplosionWave(ptr.worldX, ptr.worldY, 240);
      } else {
        this.spawnCounter++;
        const kind = this.activeTool as ActorKind;
        const role = kind.startsWith('bad') ? 'bad' : kind === 'crate' ? 'neutral' : 'good';
        this.physicsWorld.createActor({
          id: `spawn-${this.spawnCounter}`,
          kind,
          role,
          x: ptr.worldX,
          y: ptr.worldY,
          width: kind === 'crate' ? 68 : 96,
          height: kind === 'crate' ? 68 : 64,
          radius: kind === 'goodCapsule' ? 22 : 36,
          controllable: true,
        });
        SoundEngine.playSwitch();
      }
    });

    this.input.on('pointermove', (ptr: Phaser.Input.Pointer) => {
      if (this.dragging) this.physicsWorld.moveDrag(ptr.worldX, ptr.worldY);
      else this.viewport.movePan(ptr);
    });

    this.input.on('pointerup', (ptr: Phaser.Input.Pointer) => {
      this.viewport.endPan(ptr);
      if (this.dragging) {
        this.physicsWorld.endDrag();
        this.dragging = false;
      }
    });
  }

  private renderDomHud(): void {
    const root = document.getElementById('hud-root');
    if (!root) return;

    const tools: Array<{ id: SpawnTool; label: string }> = [
      { id: 'grab', label: 'grab' },
      { id: 'goodBox', label: '+ Good Box' },
      { id: 'goodBall', label: '+ Good Ball' },
      { id: 'goodCapsule', label: '+ Capsule' },
      { id: 'badBox', label: '+ Bad Box' },
      { id: 'crate', label: '+ Crate' },
      { id: 'explode', label: 'shockwave' },
    ];

    root.innerHTML = `
      <div class="hud-top">
        <div class="hud-actions hud-interactive">
          ${tools
            .map(
              (t) => `<button type="button" class="hud-btn ${t.id === this.activeTool ? 'active' : ''}" data-tool="${t.id}">${t.label}</button>`,
            )
            .join('')}
        </div>
        <div class="hud-actions hud-interactive">
          <button type="button" class="hud-btn ${this.debugOn ? 'active' : ''}" data-debug>vectors</button>
          <button type="button" class="hud-btn warn" data-reset>↻ clear</button>
          <button type="button" class="hud-btn primary" data-menu>← menu</button>
        </div>
      </div>

      <div class="hud-objective-banner">
        <span>Sandbox Playground — Drag objects with MouseJoint, spawn Box2D v3 shapes, or click Shockwave anywhere!</span>
      </div>

      <div class="hud-bottom">
        <div class="hud-dock hud-interactive" data-sliders></div>
      </div>
    `;

    root.querySelectorAll<HTMLElement>('[data-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTool = btn.dataset.tool as SpawnTool;
        root.querySelectorAll('[data-tool]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    root.querySelector('[data-debug]')?.addEventListener('click', (e) => {
      this.debugOn = !this.debugOn;
      this.debugRenderer.setVisible(this.debugOn);
      (e.currentTarget as HTMLElement).classList.toggle('active', this.debugOn);
    });
    root.querySelector('[data-reset]')?.addEventListener('click', () => this.scene.restart());
    root.querySelector('[data-menu]')?.addEventListener('click', () => this.scene.start('MenuScene'));

    const dock = root.querySelector('[data-sliders]');
    if (!dock) return;

    const addSlider = (label: string, min: number, max: number, init: number, step: number, onInput: (v: number) => void): void => {
      const wrap = document.createElement('div');
      wrap.className = 'slider-control';
      wrap.innerHTML = `
        <div class="slider-header">
          <span class="slider-label">${label}</span>
          <span class="slider-val">${init.toFixed(2)}</span>
        </div>
        <input type="range" class="physics-range" min="${min}" max="${max}" step="${step}" value="${init}" />
      `;
      const input = wrap.querySelector('input')!;
      const valEl = wrap.querySelector('.slider-val')!;
      input.addEventListener('input', () => {
        const v = Number(input.value);
        valEl.textContent = v.toFixed(2);
        onInput(v);
      });
      dock.appendChild(wrap);
    };

    addSlider('Friction (μ)', 0, 1.5, 0.45, 0.02, (v) => this.physicsWorld.setControllableFriction(v));
    addSlider('Bounciness (e)', 0, 1.0, 0.35, 0.02, (v) => this.physicsWorld.setControllableRestitution(v));
    addSlider('Gravity X', -12, 12, 0, 0.5, (v) => {
      const r = this.physicsWorld.step(0);
      this.physicsWorld.setGravity(v, r.telemetry.gravityY);
    });
    addSlider('Gravity Y', -12, 14, 10, 0.5, (v) => {
      const r = this.physicsWorld.step(0);
      this.physicsWorld.setGravity(r.telemetry.gravityX, v);
    });
    addSlider('Air Drag', 0, 3.0, 0.05, 0.05, (v) => this.physicsWorld.setControllableDamping(v));
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;
    const res = this.physicsWorld.step(dt);
    const snapshots = this.physicsWorld.getBodySnapshots();
    for (const imp of res.impacts) {
      SoundEngine.playImpact(imp.speed, imp.isBouncy);
      this.artLayer.addImpactSparks(imp.x, imp.y, imp.speed, imp.isBouncy);
    }
    this.artLayer.update(
      dt,
      SANDBOX_BASE_LEVEL,
      snapshots,
      this.physicsWorld.getLasers(),
      this.physicsWorld.getBombs(),
      this.physicsWorld.getSpringLinks(),
      0,
    );
    this.debugRenderer.render(this.physicsWorld, snapshots, true);
  }
}
