import Phaser from 'phaser';
import { LevelDefinition } from '../levels/types';
import { Box2DDebugRenderer } from '../physics/DebugRenderer';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { SceneArtLayer } from '../render/ProceduralArt';
import { ViewportController } from '../render/Viewport';
import { SoundEngine } from '../audio/SoundEngine';

interface LessonSpec {
  id: string;
  title: string;
  concept: string;
  formula: string;
  explanation: string;
  level: LevelDefinition;
}

const LESSONS: LessonSpec[] = [
  {
    id: 'lesson-friction',
    title: '1. Dry Friction (μ)',
    concept: 'F_friction ≤ μ · N opposes relative sliding motion between surfaces.',
    formula: 'F_f = μ · m · g · cos(θ)',
    explanation:
      'Drag the Friction slider or grab the box directly! Notice how at μ = 0.0 the box slides smoothly down the ramp, while raising μ > tan(θ) arrests motion.',
    level: {
      id: 'lab-1',
      number: 1,
      chapter: 0,
      chapterName: 'Interactive Lab',
      title: 'Friction Lab',
      subtitle: 'Slide & Drag',
      objectiveText: 'Drag the object with your mouse or adjust Friction (μ).',
      hint: 'Grab any box with your mouse!',
      parTime: 999,
      bannerText: 'LAB 1 · FRICTION',
      bannerX: 1060,
      bannerY: 112,
      winCondition: 'good_rest_in_target',
      controls: {
        friction: { min: 0, max: 1.5, initial: 0.35, step: 0.02 },
        gravityX: { min: -10, max: 10, initial: 0, step: 0.5 },
        allowPausePlan: true,
      },
      actors: [
        { id: 'lab-box', kind: 'goodBox', role: 'good', x: 200, y: 240, width: 110, height: 72, friction: 0.35 },
        { id: 'lab-crate', kind: 'crate', role: 'neutral', x: 420, y: 220, width: 70, height: 70, friction: 0.8, controllable: false },
      ],
      platforms: [
        { x: 470, y: 465, w: 860, h: 26, angleDeg: 10, friction: 0.6, style: 'ground' },
        { x: 1050, y: 545, w: 460, h: 26, friction: 0.6, style: 'steel' },
      ],
      zones: [],
    },
  },
  {
    id: 'lesson-gravity',
    title: '2. Gravity Vector & Scale',
    concept: 'Box2D v3 supports both global gravity (gx, gy) and per-body gravityScale.',
    formula: 'F_g = m · g_world · gravityScale',
    explanation:
      'Move Gravity X/Y sliders or drop bodies into the purple Anti-Gravity zone (-1.2×) and blue Zero-G zone (0×) to observe independent gravitational acceleration!',
    level: {
      id: 'lab-2',
      number: 2,
      chapter: 0,
      chapterName: 'Interactive Lab',
      title: 'Gravity Lab',
      subtitle: 'Vector Fields',
      objectiveText: 'Drag bodies between normal, Anti-G, and Zero-G zones.',
      hint: 'Use mouse drag!',
      parTime: 999,
      bannerText: 'LAB 2 · GRAVITY',
      bannerX: 1060,
      bannerY: 112,
      winCondition: 'good_rest_in_target',
      controls: {
        gravityX: { min: -12, max: 12, initial: 0, step: 0.5 },
        gravityY: { min: -12, max: 14, initial: 10, step: 0.5 },
        gravityScale: { min: -1.5, max: 2.5, initial: 1.0, step: 0.1 },
        allowPausePlan: true,
      },
      actors: [
        { id: 'lab-ball', kind: 'goodBall', role: 'good', x: 250, y: 220, radius: 42, restitution: 0.55 },
        { id: 'lab-cap', kind: 'goodCapsule', role: 'good', x: 930, y: 240, width: 104, radius: 24, restitution: 0.4 },
      ],
      platforms: [
        { x: 640, y: 550, w: 1240, h: 26, style: 'ground' },
      ],
      zones: [
        { id: 'z-anti', kind: 'antigravity', x: 480, y: 360, w: 220, h: 320, gravityScale: -1.1, label: 'ANTI-G (-1.1×)' },
        { id: 'z-zero', kind: 'zeroG', x: 800, y: 360, w: 220, h: 320, gravityScale: 0, label: 'ZERO-G (0×)' },
      ],
    },
  },
  {
    id: 'lesson-restitution',
    title: '3. Restitution (e)',
    concept: 'Coefficient of restitution e = v_after / v_before determines bounce elasticity.',
    formula: 'h_bounce = e² · h_drop',
    explanation:
      'Compare the Green Ball (controlled by your Restitution slider) against the Blue Decoy Ball (fixed e = 0.85) and Gray Crate (e = 0.05) on the rubber floor!',
    level: {
      id: 'lab-3',
      number: 3,
      chapter: 0,
      chapterName: 'Interactive Lab',
      title: 'Restitution Lab',
      subtitle: 'Elasticity',
      objectiveText: 'Pick up and drop the spheres to compare rebound height.',
      hint: 'Drag balls high and release!',
      parTime: 999,
      bannerText: 'LAB 3 · BOUNCE',
      bannerX: 1060,
      bannerY: 112,
      winCondition: 'good_rest_in_target',
      controls: {
        restitution: { min: 0, max: 1.0, initial: 0.9, step: 0.02 },
        friction: { min: 0, max: 1.2, initial: 0.3, step: 0.02 },
        allowPausePlan: true,
      },
      actors: [
        { id: 'b-green', kind: 'goodBall', role: 'good', x: 340, y: 170, radius: 44, restitution: 0.9 },
        { id: 'b-blue', kind: 'decoyBall', role: 'neutral', x: 640, y: 170, radius: 44, restitution: 0.85, controllable: false },
        { id: 'b-crate', kind: 'crate', role: 'neutral', x: 940, y: 170, width: 78, height: 78, restitution: 0.05, controllable: false },
      ],
      platforms: [
        { x: 640, y: 545, w: 1220, h: 28, restitution: 0.85, style: 'rubber' },
      ],
      zones: [],
    },
  },
  {
    id: 'lesson-torque',
    title: '4. Torque & Rolling Grip',
    concept: 'Angular torque τ creates linear rolling acceleration only when surface friction μ > 0.',
    formula: 'τ = I · α,   F_traction ≤ μ · N',
    explanation:
      'Hold A/D (or Spin buttons) while setting Friction = 0 vs Friction = 1.0. Watch the spin bar on the ball and notice how rolling requires tangential grip!',
    level: {
      id: 'lab-4',
      number: 4,
      chapter: 0,
      chapterName: 'Interactive Lab',
      title: 'Torque Lab',
      subtitle: 'Angular Motion',
      objectiveText: 'Experiment with Spin torque vs Friction on the curved Chain track.',
      hint: 'Hold A or D to apply torque!',
      parTime: 999,
      bannerText: 'LAB 4 · TORQUE',
      bannerX: 1060,
      bannerY: 112,
      winCondition: 'good_rest_in_target',
      controls: {
        friction: { min: 0, max: 1.5, initial: 0.85, step: 0.05 },
        torque: { strength: 60, label: 'Spin' },
        allowPausePlan: true,
      },
      actors: [
        { id: 't-ball', kind: 'goodBall', role: 'good', x: 640, y: 360, radius: 48, friction: 0.85 },
      ],
      platforms: [],
      chains: [
        {
          id: 'lab-track',
          friction: 0.8,
          points: [
            { x: 80, y: 270 },
            { x: 240, y: 455 },
            { x: 460, y: 535 },
            { x: 820, y: 535 },
            { x: 1040, y: 455 },
            { x: 1200, y: 270 },
          ],
        },
      ],
      zones: [],
    },
  },
  {
    id: 'lesson-box2d3',
    title: '5. Box2D v3 Showcase',
    concept: 'Explore Joints, Distance Springs, Raycast Lasers, Wind & Breakable Glass.',
    formula: 'Box2D v3 Soft-Step Solver',
    explanation:
      'Grab the Capsule or Ball with your mouse! Slice the red Raycast Laser to toggle the motorized spinner, bounce on the yellow Distance-joint bridge, or smash the glass pane!',
    level: {
      id: 'lab-5',
      number: 5,
      chapter: 0,
      chapterName: 'Interactive Lab',
      title: 'Box2D v3 Playground',
      subtitle: 'All New Features',
      objectiveText: 'Drag objects with mouse to test Joints, Raycast Lasers & Glass!',
      hint: 'Drag & fling!',
      parTime: 999,
      bannerText: 'LAB 5 · BOX2D v3',
      bannerX: 1060,
      bannerY: 112,
      winCondition: 'good_rest_in_target',
      controls: {
        friction: { min: 0, max: 1.2, initial: 0.4, step: 0.02 },
        restitution: { min: 0, max: 1.0, initial: 0.5, step: 0.02 },
        damping: { min: 0, max: 2.5, initial: 0.1, step: 0.1 },
        explodeButton: { label: 'Detonate Bomb' },
        allowPausePlan: true,
      },
      actors: [
        { id: 's-ball', kind: 'goodBall', role: 'good', x: 180, y: 260, radius: 40, restitution: 0.5 },
        { id: 's-cap', kind: 'goodCapsule', role: 'good', x: 960, y: 220, width: 98, radius: 22, restitution: 0.4 },
      ],
      platforms: [
        { x: 640, y: 555, w: 1240, h: 26, style: 'ground' },
        { x: 150, y: 480, w: 260, h: 24, style: 'steel' },
        { x: 640, y: 480, w: 220, h: 24, style: 'steel' },
      ],
      springBridges: [
        { id: 'lab-spring', x1: 280, y1: 470, x2: 530, y2: 470, segments: 5, hertz: 5.5, dampingRatio: 0.25 },
      ],
      hinges: [
        {
          id: 'lab-spin',
          x: 640,
          y: 350,
          w: 170,
          h: 16,
          enableMotor: true,
          motorSpeed: 2.2,
          maxMotorTorque: 250,
          style: 'blade',
          triggerTag: 'lab-laser',
          triggeredMotorSpeed: -2.2,
        },
      ],
      breakables: [
        { id: 'lab-glass', x: 1040, y: 455, w: 20, h: 175, breakSpeedThreshold: 5.0, material: 'glass' },
      ],
      lasers: [
        { id: 'l-ray', x1: 390, y1: 180, x2: 390, y2: 360, triggerTag: 'lab-laser' },
      ],
      bombs: [
        { id: 'lab-bomb', x: 860, y: 515, radiusPx: 210, magnitude: 65, triggerMode: 'button' },
      ],
      zones: [
        { id: 'lab-wind', kind: 'wind', x: 190, y: 220, w: 170, h: 240, forceX: 12, forceY: -36, label: 'WIND' },
      ],
    },
  },
];

export class LessonsScene extends Phaser.Scene {
  private currentIdx = 0;
  private physicsWorld!: PhysicsWorld;
  private artLayer!: SceneArtLayer;
  private viewport!: ViewportController;
  private debugRenderer!: Box2DDebugRenderer;
  private debugOn = true;
  private torqueDir: -1 | 0 | 1 = 0;
  private speedEl: HTMLElement | null = null;
  private dragActive = false;

  constructor() {
    super('LessonsScene');
  }

  init(data?: { index?: number }): void {
    this.currentIdx = data?.index ?? 0;
    this.torqueDir = 0;
    this.dragActive = false;
  }

  create(): void {
    const lesson = LESSONS[this.currentIdx];
    this.physicsWorld = new PhysicsWorld(lesson.level);
    this.artLayer = new SceneArtLayer(this, lesson.level);
    this.viewport = new ViewportController(this, lesson.level.actors.find((a) => a.role === 'good')?.x ?? 640);
    this.debugRenderer = new Box2DDebugRenderer(this);
    this.debugRenderer.setVisible(this.debugOn);

    this.renderOverlay(lesson);
    this.bindPointerDrag();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      const root = document.getElementById('hud-root');
      if (root) root.innerHTML = '';
      this.debugRenderer.destroy();
      this.physicsWorld.destroy();
    });
  }

  private bindPointerDrag(): void {
    this.input.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
      this.dragActive = this.physicsWorld.startDrag(ptr.worldX, ptr.worldY);
      if (!this.dragActive) this.viewport.beginPan(ptr);
    });
    this.input.on('pointermove', (ptr: Phaser.Input.Pointer) => {
      if (this.dragActive) this.physicsWorld.moveDrag(ptr.worldX, ptr.worldY);
      else this.viewport.movePan(ptr);
    });
    this.input.on('pointerup', (ptr: Phaser.Input.Pointer) => {
      this.viewport.endPan(ptr);
      if (this.dragActive) {
        this.physicsWorld.endDrag();
        this.dragActive = false;
      }
    });
  }

  private renderOverlay(lesson: LessonSpec): void {
    const root = document.getElementById('hud-root');
    if (!root) return;

    const c = lesson.level.controls;
    root.innerHTML = `
      <div class="hud-top">
        <div class="hud-actions hud-interactive">
          ${LESSONS.map(
            (l, i) => `
            <button type="button" class="hud-btn ${i === this.currentIdx ? 'active' : ''}" data-lesson="${i}">
              ${l.title}
            </button>
          `,
          ).join('')}
        </div>
        <div class="hud-actions hud-interactive">
          <span class="hud-pill hud-telemetry">v: <strong data-speed>0.0</strong> m/s</span>
          <button type="button" class="hud-btn ${this.debugOn ? 'active' : ''}" data-debug>vectors</button>
          <button type="button" class="hud-btn warn" data-reset>↻ reset</button>
          <button type="button" class="hud-btn primary" data-menu>← menu</button>
        </div>
      </div>

      <div class="lesson-card hud-interactive" style="align-self:flex-start; margin-top:6px;">
        <h3>${lesson.title} · <span class="formula">${lesson.formula}</span></h3>
        <p>${lesson.explanation}</p>
      </div>

      <div class="hud-bottom">
        <div class="hud-dock hud-interactive" data-sliders></div>
      </div>
    `;

    this.speedEl = root.querySelector('[data-speed]');
    root.querySelectorAll<HTMLElement>('[data-lesson]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.scene.restart({ index: Number(btn.dataset.lesson) });
      });
    });
    root.querySelector('[data-debug]')?.addEventListener('click', (e) => {
      this.debugOn = !this.debugOn;
      this.debugRenderer.setVisible(this.debugOn);
      (e.currentTarget as HTMLElement).classList.toggle('active', this.debugOn);
    });
    root.querySelector('[data-reset]')?.addEventListener('click', () => this.scene.restart({ index: this.currentIdx }));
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

    if (c.friction) {
      addSlider('Friction (μ)', c.friction.min, c.friction.max, c.friction.initial, c.friction.step ?? 0.02, (v) =>
        this.physicsWorld.setControllableFriction(v),
      );
    }
    if (c.restitution) {
      addSlider('Restitution (e)', c.restitution.min, c.restitution.max, c.restitution.initial, c.restitution.step ?? 0.02, (v) =>
        this.physicsWorld.setControllableRestitution(v),
      );
    }
    if (c.gravityX) {
      addSlider('Gravity X', c.gravityX.min, c.gravityX.max, c.gravityX.initial, c.gravityX.step ?? 0.5, (v) => {
        const res = this.physicsWorld.step(0);
        this.physicsWorld.setGravity(v, res.telemetry.gravityY);
      });
    }
    if (c.gravityY) {
      addSlider('Gravity Y', c.gravityY.min, c.gravityY.max, c.gravityY.initial, c.gravityY.step ?? 0.5, (v) => {
        const res = this.physicsWorld.step(0);
        this.physicsWorld.setGravity(res.telemetry.gravityX, v);
      });
    }
    if (c.gravityScale) {
      addSlider('Gravity Scale ×', c.gravityScale.min, c.gravityScale.max, c.gravityScale.initial, c.gravityScale.step ?? 0.1, (v) =>
        this.physicsWorld.setControllableGravityScale(v),
      );
    }
    if (c.damping) {
      addSlider('Air Drag', c.damping.min, c.damping.max, c.damping.initial, c.damping.step ?? 0.1, (v) =>
        this.physicsWorld.setControllableDamping(v),
      );
    }
    if (c.torque) {
      const ccw = document.createElement('button');
      ccw.className = 'hud-btn primary';
      ccw.textContent = '↺ spin left';
      ccw.onpointerdown = () => (this.torqueDir = -1);
      ccw.onpointerup = () => (this.torqueDir = 0);
      ccw.onpointerleave = () => (this.torqueDir = 0);

      const cw = document.createElement('button');
      cw.className = 'hud-btn primary';
      cw.textContent = '↻ spin right';
      cw.onpointerdown = () => (this.torqueDir = 1);
      cw.onpointerup = () => (this.torqueDir = 0);
      cw.onpointerleave = () => (this.torqueDir = 0);
      dock.append(ccw, cw);
    }
    if (c.explodeButton) {
      const exp = document.createElement('button');
      exp.className = 'hud-btn danger';
      exp.textContent = `${c.explodeButton.label}`;
      exp.onclick = () => {
        const blasts = this.physicsWorld.detonateAllBombs();
        if (blasts.length > 0) {
          SoundEngine.playExplosion();
          for (const b of blasts) this.artLayer.addExplosionWave(b.x, b.y, b.radiusPx);
        }
      };
      dock.appendChild(exp);
    }
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;
    const lesson = LESSONS[this.currentIdx];
    if (this.torqueDir !== 0 && lesson.level.controls.torque) {
      this.physicsWorld.applyControllableTorque(this.torqueDir * lesson.level.controls.torque.strength);
    }
    const res = this.physicsWorld.step(dt);
    const snapshots = this.physicsWorld.getBodySnapshots();
    for (const sh of res.shatters) {
      SoundEngine.playShatter();
      this.artLayer.addShatterBurst(sh.x, sh.y, sh.material);
    }
    this.artLayer.update(
      dt,
      lesson.level,
      snapshots,
      this.physicsWorld.getLasers(),
      this.physicsWorld.getBombs(),
      this.physicsWorld.getSpringLinks(),
      0,
    );
    if (!this.dragActive) {
      const focus = snapshots.find((sn) => sn.role === 'good' && sn.kind !== 'cartWheel');
      if (focus) this.viewport.follow(focus.x, focus.vx, dt);
    }
    this.debugRenderer.render(this.physicsWorld, snapshots, true);
    if (this.speedEl) this.speedEl.textContent = res.telemetry.primarySpeed.toFixed(1);
  }
}
