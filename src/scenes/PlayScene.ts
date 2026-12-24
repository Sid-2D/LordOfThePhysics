import Phaser from 'phaser';
import { trackEvent } from '../analytics/Analytics';
import { SoundEngine } from '../audio/SoundEngine';
import { ALL_LEVELS, getLevelById, getNextLevel } from '../levels/allLevels';
import { LevelDefinition } from '../levels/types';
import { Box2DDebugRenderer } from '../physics/DebugRenderer';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { SceneArtLayer } from '../render/ProceduralArt';
import { EdgeMarker, ViewportController } from '../render/Viewport';
import { ProgressStore } from '../state/ProgressStore';
import { HudOverlay } from '../ui/HudOverlay';

export interface PlaySceneData {
  levelId?: string;
  resets?: number;
}

export class PlayScene extends Phaser.Scene {
  private level!: LevelDefinition;
  private physicsWorld!: PhysicsWorld;
  private artLayer!: SceneArtLayer;
  private debugRenderer!: Box2DDebugRenderer;
  private hud!: HudOverlay;
  private viewport!: ViewportController;
  private edgeMarkers: EdgeMarker[] = [];

  private torqueHold: -1 | 0 | 1 = 0;
  private keyTorqueHold: -1 | 0 | 1 = 0;
  private debugOn = false;
  private resets = 0;
  private outcomeShown = false;

  constructor() {
    super('PlayScene');
  }

  init(data?: PlaySceneData): void {
    const id = data?.levelId ?? ALL_LEVELS[0].id;
    this.level = getLevelById(id) ?? ALL_LEVELS[0];
    this.resets = data?.resets ?? 0;
    this.torqueHold = 0;
    this.keyTorqueHold = 0;
    this.outcomeShown = false;
  }

  create(): void {
    this.debugOn = ProgressStore.isDebugOverlay();
    SoundEngine.setMuted(ProgressStore.isMuted());

    this.physicsWorld = new PhysicsWorld(this.level);
    this.artLayer = new SceneArtLayer(this, this.level);
    this.debugRenderer = new Box2DDebugRenderer(this);
    this.debugRenderer.setVisible(this.debugOn);
    trackEvent('level_start', { level_id: this.level.id, level_name: this.level.title, resets: this.resets });

    // Portrait phones see a square window onto the level that follows the main body.
    const primary = this.level.actors.find((a) => a.role === 'good') ?? this.level.actors.find((a) => a.role === 'bad');
    this.viewport = new ViewportController(this, primary?.x ?? this.level.carts?.[0]?.x ?? 640);
    this.edgeMarkers = this.level.zones
      .filter((z) => z.kind === 'target' || z.kind === 'badTarget')
      .map((z) => ({ x: z.x, y: z.y, w: z.w, h: z.h, label: z.label ?? (z.kind === 'target' ? 'TARGET' : 'DANGER'), danger: z.kind === 'badTarget' }));
    this.input.on('pointerdown', (ptr: Phaser.Input.Pointer) => this.viewport.beginPan(ptr));
    this.input.on('pointermove', (ptr: Phaser.Input.Pointer) => this.viewport.movePan(ptr));
    this.input.on('pointerup', (ptr: Phaser.Input.Pointer) => this.viewport.endPan(ptr));
    this.input.on('pointerupoutside', (ptr: Phaser.Input.Pointer) => this.viewport.endPan(ptr));

    this.hud = new HudOverlay(
      this.level,
      {
        onFrictionChange: (v) => this.physicsWorld.setControllableFriction(v),
        onRestitutionChange: (v) => this.physicsWorld.setControllableRestitution(v),
        onGravityXChange: (v) => {
          const curY = this.level.controls.gravityY ? undefined : undefined;
          void curY;
          const res = this.physicsWorld.step(0);
          this.physicsWorld.setGravity(v, res.telemetry.gravityY);
        },
        onGravityYChange: (v) => {
          const res = this.physicsWorld.step(0);
          this.physicsWorld.setGravity(res.telemetry.gravityX, v);
        },
        onDampingChange: (v) => this.physicsWorld.setControllableDamping(v),
        onGravityScaleChange: (v) => this.physicsWorld.setControllableGravityScale(v),
        onTorqueHold: (dir) => {
          this.torqueHold = dir;
        },
        onMotorToggle: (tag) => {
          if (this.physicsWorld.triggerTag(tag)) {
            SoundEngine.playSwitch();
          }
        },
        onExplode: () => {
          const blasts = this.physicsWorld.detonateAllBombs();
          if (blasts.length > 0) {
            SoundEngine.playExplosion();
            for (const b of blasts) this.artLayer.addExplosionWave(b.x, b.y, b.radiusPx);
          }
        },
        onTogglePause: () => {
          this.physicsWorld.setPaused(!this.physicsWorld.isPaused());
        },
        onToggleDebug: () => {
          this.debugOn = !this.debugOn;
          this.debugRenderer.setVisible(this.debugOn);
          ProgressStore.setDebugOverlay(this.debugOn);
        },
        onToggleMute: () => {
          const next = !SoundEngine.isMuted();
          SoundEngine.setMuted(next);
          ProgressStore.setMuted(next);
        },
        onReset: () => this.restartLevel(),
        onNextLevel: () => {
          const next = getNextLevel(this.level.id);
          if (next) this.scene.restart({ levelId: next.id, resets: 0 });
          else this.scene.start('LevelSelectScene');
        },
        onBackToMenu: () => this.scene.start('MenuScene'),
        onLevelSelect: () => this.scene.start('LevelSelectScene'),
      },
      this.debugOn,
      SoundEngine.isMuted(),
    );

    this.bindKeyboard();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.hud.destroy();
      this.debugRenderer.destroy();
      this.physicsWorld.destroy();
    });
  }

  /** Restart the level. A replay after a win starts a fresh star attempt instead of counting as a reset. */
  private restartLevel(): void {
    const won = this.physicsWorld.getStatus() === 'won';
    this.scene.restart({ levelId: this.level.id, resets: won ? 0 : this.resets + 1 });
  }

  /**
   * Keys typed into a focused slider/button belong to that control: a focused button already
   * activates on Space, and arrow keys already move a focused slider.
   */
  private static isFormControlTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    return target.tagName === 'INPUT' || target.tagName === 'BUTTON' || target.tagName === 'TEXTAREA' || target.isContentEditable;
  }

  private bindKeyboard(): void {
    const kb = this.input.keyboard;
    if (!kb) return;

    // Gameplay keys are ignored once the win/fail modal is up (R still restarts).
    const canPlay = (e: KeyboardEvent): boolean => !this.outcomeShown && !PlayScene.isFormControlTarget(e.target);

    kb.on('keydown-R', (e: KeyboardEvent) => {
      if (PlayScene.isFormControlTarget(e.target)) return;
      this.restartLevel();
    });
    kb.on('keydown-SPACE', (e: KeyboardEvent) => {
      if (!canPlay(e)) return;
      if (this.level.controls.allowPausePlan !== false) {
        this.physicsWorld.setPaused(!this.physicsWorld.isPaused());
      }
    });
    // V toggles the vector overlay (D is reserved for Spin CW).
    kb.on('keydown-V', (e: KeyboardEvent) => {
      if (PlayScene.isFormControlTarget(e.target)) return;
      this.debugOn = !this.debugOn;
      this.debugRenderer.setVisible(this.debugOn);
      ProgressStore.setDebugOverlay(this.debugOn);
    });
    kb.on('keydown-M', (e: KeyboardEvent) => {
      if (PlayScene.isFormControlTarget(e.target)) return;
      const next = !SoundEngine.isMuted();
      SoundEngine.setMuted(next);
      ProgressStore.setMuted(next);
    });
    kb.on('keydown-F', (e: KeyboardEvent) => {
      if (!canPlay(e)) return;
      const tag = this.level.controls.motorToggle?.triggerTag;
      if (tag && this.physicsWorld.triggerTag(tag)) {
        SoundEngine.playSwitch();
      }
    });
    kb.on('keydown-E', (e: KeyboardEvent) => {
      if (!canPlay(e)) return;
      if (this.level.controls.explodeButton) {
        const blasts = this.physicsWorld.detonateAllBombs();
        if (blasts.length > 0) {
          SoundEngine.playExplosion();
          for (const b of blasts) this.artLayer.addExplosionWave(b.x, b.y, b.radiusPx);
        }
      }
    });

    const keyA = kb.addKey('A', false);
    const keyD = kb.addKey('D', false);
    const keyLeft = kb.addKey('LEFT', false);
    const keyRight = kb.addKey('RIGHT', false);
    const updateKeyTorque = (e: KeyboardEvent): void => {
      // Arrow keys on a focused slider move the slider, not the body.
      const sliderFocused = PlayScene.isFormControlTarget(e.target) || PlayScene.isFormControlTarget(document.activeElement);
      const left = keyA.isDown || (!sliderFocused && keyLeft.isDown);
      const right = keyD.isDown || (!sliderFocused && keyRight.isDown);
      this.keyTorqueHold = left && !right ? -1 : right && !left ? 1 : 0;
    };
    kb.on('keydown', updateKeyTorque);
    kb.on('keyup', updateKeyTorque);
  }

  update(_time: number, delta: number): void {
    const deltaSec = delta / 1000;

    const activeDir = this.torqueHold !== 0 ? this.torqueHold : this.keyTorqueHold;
    if (activeDir !== 0 && this.level.controls.torque && !this.physicsWorld.isPaused() && !this.outcomeShown) {
      this.physicsWorld.applyControllableTorque(activeDir * this.level.controls.torque.strength);
    }

    const res = this.physicsWorld.step(deltaSec);
    const snapshots = this.physicsWorld.getBodySnapshots();

    for (const imp of res.impacts) {
      SoundEngine.playImpact(imp.speed, imp.isBouncy);
      this.artLayer.addImpactSparks(imp.x, imp.y, imp.speed, imp.isBouncy);
    }
    for (const sh of res.shatters) {
      SoundEngine.playShatter();
      this.artLayer.addShatterBurst(sh.x, sh.y, sh.material);
    }
    for (const ex of res.explosions) {
      SoundEngine.playExplosion();
      this.artLayer.addExplosionWave(ex.x, ex.y, ex.radiusPx);
    }
    if (res.switches.length > 0) {
      SoundEngine.playSwitch();
    }

    this.artLayer.update(
      deltaSec,
      this.level,
      snapshots,
      this.physicsWorld.getLasers(),
      this.physicsWorld.getBombs(),
      this.physicsWorld.getSpringLinks(),
      res.telemetry.settleProgress,
    );

    const focus =
      snapshots.find((s) => s.role === 'good' && s.kind !== 'cartWheel') ?? snapshots.find((s) => s.role === 'bad');
    if (focus) this.viewport.follow(focus.x, focus.vx, deltaSec);
    this.viewport.drawEdgeMarkers(this.edgeMarkers);

    this.debugRenderer.render(this.physicsWorld, snapshots, true);
    this.hud.updateTelemetry(res.telemetry, this.physicsWorld.isPaused(), this.debugOn, SoundEngine.isMuted());

    if (!this.outcomeShown && res.status !== 'playing') {
      this.outcomeShown = true;
      if (res.status === 'won') {
        SoundEngine.playWin();
        const rec = ProgressStore.recordWin(
          this.level.id,
          res.telemetry.elapsedSec,
          this.level.parTime,
          this.resets,
        );
        trackEvent('level_complete', {
          level_id: this.level.id,
          level_name: this.level.title,
          stars: rec.stars,
          time_sec: Math.round(res.telemetry.elapsedSec * 10) / 10,
          resets: this.resets,
        });
        this.hud.showWinModal(rec.stars, res.telemetry.elapsedSec, Boolean(getNextLevel(this.level.id)));
      } else {
        SoundEngine.playFail();
        trackEvent('level_fail', {
          level_id: this.level.id,
          level_name: this.level.title,
          reason: (res.failReason || 'unknown').slice(0, 100),
          time_sec: Math.round(res.telemetry.elapsedSec * 10) / 10,
          resets: this.resets,
        });
        this.hud.showFailModal(res.failReason || 'The simulation failed its physics goal.');
      }
    }
  }
}
