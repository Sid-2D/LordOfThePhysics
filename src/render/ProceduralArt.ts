import Phaser from 'phaser';
import { LevelDefinition, PlatformSpec, SensorZoneSpec } from '../levels/types';
import { BodySnapshot, BombState, LaserState } from '../physics/PhysicsWorld';
import { GAME_HEIGHT, GAME_WIDTH, degToRad } from '../physics/coords';

export interface CloudSprite {
  g: Phaser.GameObjects.Graphics;
  speed: number;
}

export class SceneArtLayer {
  private scene: Phaser.Scene;
  private clouds: CloudSprite[] = [];
  private bodyContainers = new Map<string, Phaser.GameObjects.Container>();
  private dynamicEffects: Phaser.GameObjects.Graphics;
  private staticLayer: Phaser.GameObjects.Graphics;
  private zoneAnimLayer: Phaser.GameObjects.Graphics;
  private targetProgressArc: Phaser.GameObjects.Graphics;
  private sparkParticles: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    maxLife: number;
    color: number;
    size: number;
  }> = [];
  private shockwaves: Array<{ x: number; y: number; radius: number; maxRadius: number; life: number; color: number }> = [];
  private trails = new Map<string, Array<{ x: number; y: number }>>();
  private animTime = 0;

  constructor(scene: Phaser.Scene, level: LevelDefinition) {
    this.scene = scene;
    this.drawSkyAndGrid(level);
    this.spawnClouds();

    this.staticLayer = scene.add.graphics().setDepth(10);
    this.zoneAnimLayer = scene.add.graphics().setDepth(15);
    this.targetProgressArc = scene.add.graphics().setDepth(18);
    this.dynamicEffects = scene.add.graphics().setDepth(50);

    this.drawTerrainAndZones(level);
  }

  private drawSkyAndGrid(level: LevelDefinition): void {
    const bg = this.scene.add.graphics().setDepth(0);
    // One sky for every level, from the original game (#586f76 -> #2b4249). A level's own
    // sky colour only tints it slightly, so chapters stay recognisable but the game reads as one.
    const tint = (base: string, own: string | undefined, amt: number): number => {
      const a = Phaser.Display.Color.HexStringToColor(base);
      if (!own) return a.color;
      const b = Phaser.Display.Color.HexStringToColor(own);
      const mix = Phaser.Display.Color.Interpolate.ColorWithColor(a, b, 100, amt * 100);
      return Phaser.Display.Color.GetColor(mix.r, mix.g, mix.b);
    };
    const topColor = tint('#586f76', level.skyTop, 0.18);
    const botColor = tint('#2b4249', level.skyBottom, 0.18);
    bg.fillGradientStyle(topColor, topColor, botColor, botColor, 1);
    bg.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Subtle scientific blueprint grid
    bg.lineStyle(1, 0xe8dcc0, 0.04);
    for (let x = 0; x <= GAME_WIDTH; x += 64) {
      bg.lineBetween(x, 0, x, GAME_HEIGHT);
    }
    for (let y = 0; y <= GAME_HEIGHT; y += 64) {
      bg.lineBetween(0, y, GAME_WIDTH, y);
    }
  }

  private spawnClouds(): void {
    const cloudConfigs = [
      { x: 180, y: 125, s: 1.0, speed: 9 },
      { x: 640, y: 88, s: 0.8, speed: 14 },
      { x: 1050, y: 140, s: 1.15, speed: 19 },
    ];
    for (const cfg of cloudConfigs) {
      const g = this.scene.add.graphics().setDepth(3);
      g.fillStyle(0xf1eeed, 0.12);
      g.fillCircle(-28 * cfg.s, 8 * cfg.s, 24 * cfg.s);
      g.fillCircle(0, -4 * cfg.s, 32 * cfg.s);
      g.fillCircle(32 * cfg.s, 6 * cfg.s, 22 * cfg.s);
      g.fillRoundedRect(-44 * cfg.s, 4 * cfg.s, 90 * cfg.s, 24 * cfg.s, 12 * cfg.s);
      g.setPosition(cfg.x, cfg.y);
      this.clouds.push({ g, speed: cfg.speed });
    }
  }

  private drawTerrainAndZones(level: LevelDefinition): void {
    const g = this.staticLayer;

    // Chain terrain fill
    if (level.chains) {
      for (const ch of level.chains) {
        if (ch.points.length < 2) continue;
        if (ch.style !== 'track') {
          g.fillStyle(0x3a5634, 0.97);
          g.beginPath();
          g.moveTo(ch.points[0].x, GAME_HEIGHT);
          for (const pt of ch.points) {
            g.lineTo(pt.x, pt.y);
          }
          g.lineTo(ch.points[ch.points.length - 1].x, GAME_HEIGHT);
          g.closePath();
          g.fillPath();
        }
        g.lineStyle(5, ch.style === 'track' ? 0xd9c9a3 : 0x141c12, 0.95);
        g.beginPath();
        g.moveTo(ch.points[0].x, ch.points[0].y);
        for (let i = 1; i < ch.points.length; i++) {
          g.lineTo(ch.points[i].x, ch.points[i].y);
        }
        g.strokePath();

        if (ch.style !== 'track') {
          g.lineStyle(2.5, 0x6b8f5a, 0.9);
          g.beginPath();
          g.moveTo(ch.points[0].x, ch.points[0].y);
          for (let i = 1; i < ch.points.length; i++) {
            g.lineTo(ch.points[i].x, ch.points[i].y);
          }
          g.strokePath();
        }
      }
    }

    // Static Platforms
    for (const p of level.platforms) {
      this.drawPlatform(p);
    }

    // Target / Zone labels
    for (const z of level.zones) {
      this.drawStaticZoneDecoration(z);
    }
  }

  private drawPlatform(p: PlatformSpec): void {
    const container = this.scene.add.container(p.x, p.y).setDepth(11);
    container.setRotation(degToRad(p.angleDeg ?? 0));
    const g = this.scene.add.graphics();

    const style = p.style ?? 'ground';
    // Palette from the original art: moss ground, warm steel, cream accents.
    let fill = 0x425f3b;
    let stroke = 0x141c12;
    let highlight = 0x6b8f5a;

    if (style === 'steel') {
      fill = 0x5b5552;
      stroke = 0x1a1011;
      highlight = 0xa99f9a;
    } else if (style === 'ice') {
      fill = 0x9fb8bf;
      stroke = 0x3e565d;
      highlight = 0xf1eeed;
    } else if (style === 'rubber') {
      fill = 0x8f2a3a;
      stroke = 0x1a1011;
      highlight = 0xe0707f;
    } else if (style === 'wood') {
      fill = 0x7a5a3a;
      stroke = 0x2a1a10;
      highlight = 0xc9a46a;
    } else if (style === 'conveyor') {
      fill = 0x2b2424;
      stroke = 0xe8c46a;
      highlight = 0xe8c46a;
    } else if (style === 'targetPad') {
      fill = 0x4a4240;
      stroke = 0xd9c9a3;
      highlight = 0xe8dcc0;
    }

    const hw = p.w * 0.5;
    const hh = p.h * 0.5;
    const radius = Math.min(6, hh * 0.6);

    if (p.oneWay) {
      g.fillStyle(fill, 0.72);
      g.fillRoundedRect(-hw, -hh, p.w, p.h, radius);
      g.lineStyle(2, 0xd9c9a3, 0.9);
      g.strokeRoundedRect(-hw, -hh, p.w, p.h, radius);
      g.lineStyle(2, 0xf1eeed, 0.85);
      g.lineBetween(-hw + 4, -hh + 2, hw - 4, -hh + 2);
    } else {
      g.fillStyle(fill, 1);
      g.fillRoundedRect(-hw, -hh, p.w, p.h, radius);
      g.lineStyle(2.2, stroke, 1);
      g.strokeRoundedRect(-hw, -hh, p.w, p.h, radius);
      g.fillStyle(highlight, 0.38);
      g.fillRect(-hw + 3, -hh + 2, Math.max(4, p.w - 6), Math.min(4, p.h * 0.35));
    }

    container.add(g);

    if (style === 'conveyor' && p.conveyorSpeed) {
      const label = this.scene.add
        .text(0, 0, p.conveyorSpeed > 0 ? '>>> BELT >>>' : '<<< BELT <<<', {
          fontFamily: 'Share Tech Mono, monospace',
          fontSize: '11px',
          color: '#e8c46a',
        })
        .setOrigin(0.5);
      container.add(label);
    }
  }

  private drawStaticZoneDecoration(z: SensorZoneSpec): void {
    if (z.kind === 'target' || z.kind === 'badTarget') {
      const isGood = z.kind === 'target';
      // Targets are the cream sign plates of the original; DANGER is wine red.
      const color = isGood ? '#efe4c8' : '#f1b8bf';
      const bg = isGood ? 0xd9c9a3 : 0x6e1a2a;
      const border = isGood ? 0xe8dcc0 : 0xe0707f;

      const cont = this.scene.add.container(z.x, z.y).setDepth(14);
      cont.setRotation(degToRad(z.angleDeg ?? 0));

      const g = this.scene.add.graphics();
      g.fillStyle(bg, isGood ? 0.16 : 0.42);
      g.fillRoundedRect(-z.w * 0.5, -z.h * 0.5, z.w, z.h, 4);
      g.lineStyle(2.4, border, 0.9);
      g.strokeRoundedRect(-z.w * 0.5, -z.h * 0.5, z.w, z.h, 4);

      const txt = this.scene.add
        .text(0, 0, z.label ?? (isGood ? 'TARGET' : 'DANGER'), {
          fontFamily: 'Share Tech Mono, monospace',
          fontSize: '15px',
          fontStyle: 'bold',
          color,
        })
        .setOrigin(0.5);
      cont.add([g, txt]);
    } else if (z.kind === 'pressurePlate') {
      const g = this.scene.add.graphics().setDepth(14);
      g.fillStyle(0xe8c46a, 0.4);
      g.fillRoundedRect(z.x - z.w * 0.5, z.y - z.h * 0.5, z.w, z.h, 4);
      g.lineStyle(2, 0xf1eeed, 0.95);
      g.strokeRoundedRect(z.x - z.w * 0.5, z.y - z.h * 0.5, z.w, z.h, 4);
      this.scene.add
        .text(z.x, z.y - z.h * 0.5 - 12, z.label ?? 'SWITCH', {
          fontFamily: 'Share Tech Mono, monospace',
          fontSize: '11px',
          color: '#e8c46a',
        })
        .setOrigin(0.5)
        .setDepth(14);
    } else if (z.label) {
      this.scene.add
        .text(z.x, z.y - z.h * 0.5 + 14, z.label, {
          fontFamily: 'Share Tech Mono, monospace',
          fontSize: '11px',
          color: '#e8dcc0',
        })
        .setOrigin(0.5)
        .setDepth(16);
    }
  }

  private getOrCreateBodyVisual(b: BodySnapshot, level: LevelDefinition): Phaser.GameObjects.Container {
    let cont = this.bodyContainers.get(b.id);
    if (cont) return cont;

    cont = this.scene.add.container(b.x, b.y).setDepth(b.kind === 'banner' || b.kind === 'screw' ? 8 : 30);
    const g = this.scene.add.graphics();

    if (b.kind === 'screw') {
      g.fillStyle(0xa99f9a, 1);
      g.fillCircle(0, 0, b.radius);
      g.lineStyle(2, 0x1a1011, 1);
      g.strokeCircle(0, 0, b.radius);
      g.lineStyle(2, 0x5b5552, 1);
      g.lineBetween(-5, -5, 5, 5);
      cont.add(g);
    } else if (b.kind === 'banner') {
      // The original's riveted level plate.
      g.fillStyle(0x786960, 1);
      g.fillRoundedRect(-b.width * 0.5, -b.height * 0.5, b.width, b.height, 4);
      g.fillStyle(0x5b5552, 0.6);
      g.fillRect(-b.width * 0.5 + 4, 2, b.width - 8, b.height * 0.5 - 6);
      g.lineStyle(2, 0x1a1011, 1);
      g.strokeRoundedRect(-b.width * 0.5, -b.height * 0.5, b.width, b.height, 4);
      const t = this.scene.add
        .text(-8, 0, level.bannerText, {
          fontFamily: 'Share Tech Mono, monospace',
          fontSize: '16px',
          fontStyle: 'bold',
          color: '#f1eeed',
        })
        .setOrigin(0.5);
      cont.add([g, t]);
    } else if (b.kind === 'goodBox' || b.kind === 'badBox' || b.kind === 'crate') {
      const isGood = b.kind === 'goodBox';
      const isCrate = b.kind === 'crate';
      // Original sprites: good box is maroon with cream trim, bad box is near-black with wine trim.
      const fill = isCrate ? 0x7a5a3a : isGood ? 0x513534 : 0x0d0807;
      const border = isCrate ? 0xc9a46a : isGood ? 0xe8dcc0 : 0xe0707f;
      const labelTxt = isCrate ? 'CRATE' : isGood ? 'GOOD\nBOX' : 'BAD\nBOX';

      g.fillStyle(fill, 1);
      g.fillRoundedRect(-b.width * 0.5, -b.height * 0.5, b.width, b.height, 8);
      g.lineStyle(3, border, 0.95);
      g.strokeRoundedRect(-b.width * 0.5, -b.height * 0.5, b.width, b.height, 8);
      g.lineStyle(1.5, 0xffffff, 0.16);
      g.strokeRoundedRect(-b.width * 0.5 + 5, -b.height * 0.5 + 5, b.width - 10, b.height - 10, 5);

      const label = this.scene.add
        .text(0, 0, labelTxt, {
          fontFamily: 'Share Tech Mono, monospace',
          fontSize: `${Math.max(12, Math.min(20, Math.round(b.height * 0.22)))}px`,
          fontStyle: 'bold',
          align: 'center',
          color: '#f1eeed',
        })
        .setOrigin(0.5);
      cont.add([g, label]);
    } else if (b.kind === 'goodBall' || b.kind === 'badBall' || b.kind === 'decoyBall') {
      const isGood = b.kind === 'goodBall';
      const isDecoy = b.kind === 'decoyBall';
      const fill = isDecoy ? 0x5b6f78 : isGood ? 0x476b44 : 0x0d0807;
      const border = isDecoy ? 0xcfd8dc : isGood ? 0xe8dcc0 : 0xe0707f;

      g.fillStyle(fill, 1);
      g.fillCircle(0, 0, b.radius);
      g.lineStyle(3.2, border, 1);
      g.strokeCircle(0, 0, b.radius);
      // Spin reference bar so angular velocity is clearly visible!
      g.lineStyle(2.5, 0xf1eeed, 0.8);
      g.lineBetween(-b.radius + 6, 0, b.radius - 6, 0);

      const label = this.scene.add
        .text(0, -b.radius * 0.36, isDecoy ? 'DECOY' : isGood ? 'GOOD' : 'BAD', {
          fontFamily: 'Share Tech Mono, monospace',
          fontSize: `${Math.max(10, Math.round(b.radius * 0.34))}px`,
          fontStyle: 'bold',
          color: '#f1eeed',
        })
        .setOrigin(0.5);
      const sub = this.scene.add
        .text(0, b.radius * 0.36, 'BALL', {
          fontFamily: 'Share Tech Mono, monospace',
          fontSize: `${Math.max(10, Math.round(b.radius * 0.32))}px`,
          fontStyle: 'bold',
          color: '#e8dcc0',
        })
        .setOrigin(0.5);
      cont.add([g, label, sub]);
    } else if (b.kind === 'goodCapsule') {
      const r = b.radius;
      const halfSpine = Math.max(2, b.width * 0.5 - r);
      g.fillStyle(0x476b44, 1);
      g.fillCircle(-halfSpine, 0, r);
      g.fillCircle(halfSpine, 0, r);
      g.fillRect(-halfSpine, -r, halfSpine * 2, r * 2);
      g.lineStyle(3, 0xe8dcc0, 1);
      g.strokeCircle(-halfSpine, 0, r);
      g.strokeCircle(halfSpine, 0, r);
      g.lineBetween(-halfSpine, -r, halfSpine, -r);
      g.lineBetween(-halfSpine, r, halfSpine, r);

      const txt = this.scene.add
        .text(0, 0, 'CAPSULE', {
          fontFamily: 'Share Tech Mono, monospace',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#f1eeed',
        })
        .setOrigin(0.5);
      cont.add([g, txt]);
    } else if (b.kind === 'hinge') {
      const col = b.style === 'blade' ? 0x8f2a3a : b.style === 'gate' ? 0x5b5552 : 0x7a5a3a;
      g.fillStyle(col, 0.95);
      g.fillRoundedRect(-b.width * 0.5, -b.height * 0.5, b.width, b.height, 6);
      g.lineStyle(2, 0xe8dcc0, 0.8);
      g.strokeRoundedRect(-b.width * 0.5, -b.height * 0.5, b.width, b.height, 6);
      g.fillStyle(0x1a1011, 1);
      g.fillCircle(0, 0, 5);
      cont.add(g);
    } else if (b.kind === 'piston') {
      g.fillStyle(0x5b5552, 1);
      g.fillRoundedRect(-b.width * 0.5, -b.height * 0.5, b.width, b.height, 5);
      g.lineStyle(2, 0xd9c9a3, 0.9);
      g.strokeRoundedRect(-b.width * 0.5, -b.height * 0.5, b.width, b.height, 5);
      cont.add(g);
    } else if (b.kind === 'bridgePlank') {
      g.fillStyle(0x7a5a3a, 1);
      g.fillRoundedRect(-b.width * 0.5, -b.height * 0.5, b.width, b.height, 4);
      g.lineStyle(1.5, 0xc9a46a, 0.8);
      g.strokeRoundedRect(-b.width * 0.5, -b.height * 0.5, b.width, b.height, 4);
      cont.add(g);
    } else if (b.kind === 'cartChassis') {
      g.fillStyle(0x476b44, 1);
      g.fillRoundedRect(-b.width * 0.5, -b.height * 0.5, b.width, b.height, 8);
      g.lineStyle(2.5, 0xe8dcc0, 1);
      g.strokeRoundedRect(-b.width * 0.5, -b.height * 0.5, b.width, b.height, 8);
      const t = this.scene.add
        .text(0, 0, 'GOOD ROVER', {
          fontFamily: 'Share Tech Mono, monospace',
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#f1eeed',
        })
        .setOrigin(0.5);
      cont.add([g, t]);
    } else if (b.kind === 'cartWheel') {
      g.fillStyle(0x241e1e, 1);
      g.fillCircle(0, 0, b.radius);
      g.lineStyle(3, 0xa99f9a, 1);
      g.strokeCircle(0, 0, b.radius);
      g.lineStyle(2, 0xd9c9a3, 0.9);
      g.lineBetween(-b.radius + 3, 0, b.radius - 3, 0);
      g.lineBetween(0, -b.radius + 3, 0, b.radius - 3);
      cont.add(g);
    } else if (b.kind === 'breakable' || b.kind === 'shard') {
      const isGlass = b.material === 'glass';
      g.fillStyle(isGlass ? 0xbcd3d8 : 0x7a5a3a, isGlass ? 0.5 : 0.95);
      g.fillRect(-b.width * 0.5, -b.height * 0.5, b.width, b.height);
      g.lineStyle(2, isGlass ? 0xf1eeed : 0xc9a46a, 0.95);
      g.strokeRect(-b.width * 0.5, -b.height * 0.5, b.width, b.height);
      if (b.kind === 'breakable') {
        g.lineStyle(1.4, 0xffffff, 0.6);
        g.lineBetween(-b.width * 0.3, -b.height * 0.3, b.width * 0.25, b.height * 0.25);
        g.lineBetween(b.width * 0.15, -b.height * 0.2, -b.width * 0.2, b.height * 0.35);
      }
      cont.add(g);
    }

    this.bodyContainers.set(b.id, cont);
    return cont;
  }

  addImpactSparks(x: number, y: number, speed: number, isBouncy: boolean): void {
    const count = Math.min(12, Math.max(3, Math.round(speed * 1.1)));
    const color = isBouncy ? 0xe0707f : 0xe8c46a;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 140;
      this.sparkParticles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.38,
        maxLife: 0.38,
        color,
        size: 2 + Math.random() * 2.5,
      });
    }
  }

  addShatterBurst(x: number, y: number, material: 'glass' | 'crate'): void {
    const color = material === 'glass' ? 0xdfeef0 : 0xc9a46a;
    for (let i = 0; i < 18; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 210;
      this.sparkParticles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.6,
        maxLife: 0.6,
        color,
        size: 3 + Math.random() * 3,
      });
    }
  }

  addExplosionWave(x: number, y: number, maxRadius: number): void {
    this.shockwaves.push({ x, y, radius: 12, maxRadius, life: 0.45, color: 0xe0707f });
    this.addShatterBurst(x, y, 'crate');
  }

  update(
    deltaSec: number,
    level: LevelDefinition,
    snapshots: BodySnapshot[],
    lasers: LaserState[],
    bombs: BombState[],
    springLinks: Array<{ x1: number; y1: number; x2: number; y2: number }>,
    settleProgress: number,
  ): void {
    this.animTime += deltaSec;

    // 1. Drift clouds
    for (const c of this.clouds) {
      c.g.x += c.speed * deltaSec;
      if (c.g.x > GAME_WIDTH + 140) c.g.x = -140;
    }

    // 2. Sync active bodies & destroy removed ones (e.g. shattered breakables)
    const activeIds = new Set<string>();
    for (const b of snapshots) {
      activeIds.add(b.id);
      const cont = this.getOrCreateBodyVisual(b, level);
      cont.setPosition(b.x, b.y);
      cont.setRotation(b.angle);

      if (b.role === 'good' || b.role === 'bad') {
        let trail = this.trails.get(b.id);
        if (!trail) {
          trail = [];
          this.trails.set(b.id, trail);
        }
        const last = trail[trail.length - 1];
        if (!last || Math.hypot(b.x - last.x, b.y - last.y) > 8) {
          trail.push({ x: b.x, y: b.y });
          if (trail.length > 22) trail.shift();
        }
      }
    }

    for (const [id, cont] of this.bodyContainers.entries()) {
      if (!activeIds.has(id)) {
        cont.destroy();
        this.bodyContainers.delete(id);
      }
    }

    // 3. Animate sensor zones (wind, antigravity, hazards)
    this.renderAnimatedZones(level);

    // 4. Target settle ring
    this.renderTargetProgress(level, settleProgress);

    // 5. Dynamic effects (trails, springs, lasers, bombs, sparks, shockwaves)
    this.renderDynamicEffects(deltaSec, snapshots, lasers, bombs, springLinks);
  }

  private renderAnimatedZones(level: LevelDefinition): void {
    const g = this.zoneAnimLayer;
    g.clear();

    for (const z of level.zones) {
      if (z.kind === 'antigravity' || z.kind === 'zeroG' || z.kind === 'heavyG') {
        const col = z.kind === 'antigravity' ? 0xc0475a : z.kind === 'zeroG' ? 0x9fb8bf : 0xe8c46a;
        g.fillStyle(col, 0.14);
        g.fillRoundedRect(z.x - z.w * 0.5, z.y - z.h * 0.5, z.w, z.h, 8);
        g.lineStyle(1.8, col, 0.65);
        g.strokeRoundedRect(z.x - z.w * 0.5, z.y - z.h * 0.5, z.w, z.h, 8);

        // Floating directional chevrons
        const dir = z.kind === 'antigravity' ? -1 : z.kind === 'heavyG' ? 1 : 0;
        if (dir !== 0) {
          g.lineStyle(2, col, 0.55);
          for (let i = 0; i < 4; i++) {
            const frac = ((this.animTime * 0.65 + i * 0.25) % 1);
            const yOff = dir < 0 ? (0.5 - frac) * (z.h - 24) : (frac - 0.5) * (z.h - 24);
            const cy = z.y + yOff;
            g.lineBetween(z.x - 14, cy - dir * 6, z.x, cy + dir * 6);
            g.lineBetween(z.x, cy + dir * 6, z.x + 14, cy - dir * 6);
          }
        }
      } else if (z.kind === 'wind' || z.kind === 'boost') {
        g.fillStyle(0xd9c9a3, 0.1);
        g.fillRoundedRect(z.x - z.w * 0.5, z.y - z.h * 0.5, z.w, z.h, 8);
        g.lineStyle(1.5, 0xe8dcc0, 0.5);
        g.strokeRoundedRect(z.x - z.w * 0.5, z.y - z.h * 0.5, z.w, z.h, 8);

        const fx = z.forceX ?? 0;
        const fy = z.forceY ?? 0;
        const mag = Math.hypot(fx, fy) || 1;
        const ux = fx / mag;
        const uy = fy / mag;
        g.lineStyle(2, 0xf1eeed, 0.5);
        for (let i = 0; i < 5; i++) {
          const phase = (this.animTime * 1.1 + i * 0.2) % 1;
          const sx = z.x + (phase - 0.5) * (z.w * 0.6) * ux + ((i % 2 === 0 ? -1 : 1) * z.w * 0.18 * (1 - Math.abs(ux)));
          const sy = z.y + (phase - 0.5) * (z.h * 0.6) * uy + ((i % 2 === 0 ? -1 : 1) * z.h * 0.18 * (1 - Math.abs(uy)));
          g.lineBetween(sx - ux * 12, sy - uy * 12, sx + ux * 12, sy + uy * 12);
        }
      } else if (z.kind === 'hazard') {
        g.fillStyle(0x6e1a2a, 0.5);
        g.fillRect(z.x - z.w * 0.5, z.y - z.h * 0.5, z.w, z.h);
        g.lineStyle(2, 0xe0707f, 0.9);
        g.strokeRect(z.x - z.w * 0.5, z.y - z.h * 0.5, z.w, z.h);
      }
    }
  }

  private renderTargetProgress(level: LevelDefinition, settleProgress: number): void {
    const g = this.targetProgressArc;
    g.clear();
    if (settleProgress <= 0.02) return;

    const tz = level.zones.find((z) => z.kind === 'target');
    if (!tz) return;

    g.lineStyle(4.5, 0xe8dcc0, 0.95);
    g.beginPath();
    g.arc(tz.x, tz.y, Math.min(tz.w, tz.h) * 0.42, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * settleProgress, false);
    g.strokePath();
  }

  private renderDynamicEffects(
    deltaSec: number,
    snapshots: BodySnapshot[],
    lasers: LaserState[],
    bombs: BombState[],
    springLinks: Array<{ x1: number; y1: number; x2: number; y2: number }>,
  ): void {
    const g = this.dynamicEffects;
    g.clear();

    // Motion trails
    for (const [id, pts] of this.trails.entries()) {
      const snap = snapshots.find((s) => s.id === id);
      const col = snap?.role === 'bad' ? 0xe0707f : 0x8fb07e;
      for (let i = 1; i < pts.length; i++) {
        const alpha = (i / pts.length) * 0.28;
        g.lineStyle(3, col, alpha);
        g.lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
      }
    }

    // Distance-joint springs
    for (const s of springLinks) {
      g.lineStyle(2.2, 0xe8c46a, 0.85);
      g.lineBetween(s.x1, s.y1, s.x2, s.y2);
      g.fillStyle(0xf1eeed, 1);
      g.fillCircle(s.x1, s.y1, 3);
    }

    // Real-time Box2D Raycast Lasers
    for (const l of lasers) {
      const color = l.triggered ? 0x8fb07e : 0xe0707f;
      g.lineStyle(6, color, 0.25);
      g.lineBetween(l.spec.x1, l.spec.y1, l.hitX, l.hitY);
      g.lineStyle(2.2, color, 0.98);
      g.lineBetween(l.spec.x1, l.spec.y1, l.hitX, l.hitY);

      g.fillStyle(0x241e1e, 1);
      g.fillCircle(l.spec.x1, l.spec.y1, 7);
      g.fillStyle(color, 1);
      g.fillCircle(l.hitX, l.hitY, 5);
    }

    // Bombs
    for (const bomb of bombs) {
      if (bomb.detonated) continue;
      const pulse = 0.7 + 0.3 * Math.sin(this.animTime * 6);
      g.lineStyle(1.8, 0xe0707f, 0.3 * pulse);
      g.strokeCircle(bomb.spec.x, bomb.spec.y, bomb.spec.radiusPx);
      g.fillStyle(0x0d0807, 1);
      g.fillCircle(bomb.spec.x, bomb.spec.y, 16);
      g.lineStyle(2.5, 0xe0707f, 0.95);
      g.strokeCircle(bomb.spec.x, bomb.spec.y, 16);
      g.fillStyle(0xe8c46a, pulse);
      g.fillCircle(bomb.spec.x + 8, bomb.spec.y - 12, 4);
    }

    // Sparks
    for (let i = this.sparkParticles.length - 1; i >= 0; i--) {
      const p = this.sparkParticles[i];
      p.life -= deltaSec;
      if (p.life <= 0) {
        this.sparkParticles.splice(i, 1);
        continue;
      }
      p.x += p.vx * deltaSec;
      p.y += p.vy * deltaSec;
      p.vy += 220 * deltaSec;
      g.fillStyle(p.color, p.life / p.maxLife);
      g.fillCircle(p.x, p.y, p.size);
    }

    // Shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= deltaSec;
      if (sw.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const prog = 1 - sw.life / 0.45;
      const r = 12 + (sw.maxRadius - 12) * prog;
      g.lineStyle(4 * (1 - prog), sw.color, 1 - prog);
      g.strokeCircle(sw.x, sw.y, r);
    }
  }
}
