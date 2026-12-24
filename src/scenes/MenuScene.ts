import Phaser from 'phaser';
import {
  b2BodyId,
  b2BodyType,
  b2CreateBody,
  b2CreatePolygonShape,
  b2CreateWorld,
  b2CreateWorldArray,
  b2DefaultBodyDef,
  b2DefaultShapeDef,
  b2DefaultWorldDef,
  b2MakeBox,
  b2MakeRoundedBox,
  b2Vec2,
  b2World_SetGravity,
  b2World_Step,
  b2WorldId,
  b2Body_GetTransform,
  b2Body_ApplyLinearImpulseToCenter,
} from 'phaser-box2d';
import { destroyBox2DWorldSafe } from '../physics/worldSafe';
import { ViewportController } from '../render/Viewport';
import { addMenuProps } from '../render/MenuProps';
import { ProgressStore } from '../state/ProgressStore';
import { ALL_LEVELS } from '../levels/allLevels';
import { GAME_HEIGHT, GAME_WIDTH, toScreenAngle, toScreenPos, toWorldPos, toWorldSize } from '../physics/coords';

interface MenuPhysicsItem {
  bodyId: b2BodyId;
  visual: Phaser.GameObjects.Container;
}

export class MenuScene extends Phaser.Scene {
  private worldId!: b2WorldId;
  private items: MenuPhysicsItem[] = [];
  private transitioning = false;
  private accumulator = 0;

  constructor() {
    super('MenuScene');
  }

  create(): void {
    const hudRoot = document.getElementById('hud-root');
    if (hudRoot) hudRoot.innerHTML = '';

    this.items = [];
    this.transitioning = false;
    this.accumulator = 0;

    this.drawBackdrop();
    addMenuProps(this);
    this.initPhysics();
    new ViewportController(this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.worldId) {
        destroyBox2DWorldSafe(this.worldId);
      }
    });
  }

  private drawBackdrop(): void {
    const bg = this.add.graphics();
    // The original menu: flat maroon ground with a soft vignette.
    bg.fillGradientStyle(0x5a3b3a, 0x5a3b3a, 0x3f2828, 0x3f2828, 1);
    bg.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    bg.lineStyle(1, 0xe8dcc0, 0.035);
    for (let x = 0; x <= GAME_WIDTH; x += 64) bg.lineBetween(x, 0, x, GAME_HEIGHT);
    for (let y = 0; y <= GAME_HEIGHT; y += 64) bg.lineBetween(0, y, GAME_WIDTH, y);

    const stars = ProgressStore.getTotalStars();
    const maxStars = ALL_LEVELS.length * 3;
    const completed = ProgressStore.getCompletedCount();

    this.add
      .text(GAME_WIDTH / 2, 46, `${completed}/${ALL_LEVELS.length} levels · ★ ${stars}/${maxStars}`, {
        fontFamily: 'Share Tech Mono, monospace',
        fontSize: '16px',
        color: '#c9a89c',
      })
      .setOrigin(0.5);
  }

  private initPhysics(): void {
    b2CreateWorldArray();
    const wDef = b2DefaultWorldDef();
    wDef.gravity = new b2Vec2(0, 0); // Zero-G until button click!
    this.worldId = b2CreateWorld(wDef);

    // Floor and side walls
    this.makeStaticWall(GAME_WIDTH / 2, GAME_HEIGHT - 8, GAME_WIDTH, 18);
    this.makeStaticWall(8, GAME_HEIGHT / 2, 16, GAME_HEIGHT);
    this.makeStaticWall(GAME_WIDTH - 8, GAME_HEIGHT / 2, 16, GAME_HEIGHT);

    // Title Card
    this.createMenuCard(
      GAME_WIDTH / 2,
      195,
      700,
      165,
      0x372f2f,
      0x0d0808,
      'LORD OF THE PHYSICS',
      'bend gravity, friction, bounce, joints, lasers & blasts',
    );

    // Buttons: wine for the main action, charcoal plates for the rest (the original palette).
    this.createMenuButton(GAME_WIDTH / 2, 355, 360, 62, 0x6e1a2a, 0x8f4e5a, '▶  play campaign', () => {
      this.launchAfterDrop(() => this.scene.start('PlayScene', { levelId: 'level-1' }));
    });

    this.createMenuButton(GAME_WIDTH / 2, 434, 360, 56, 0x372f2f, 0x5a504f, 'level select', () => {
      this.launchAfterDrop(() => this.scene.start('LevelSelectScene'));
    });

    this.createMenuButton(GAME_WIDTH / 2 - 175, 514, 320, 56, 0x372f2f, 0x5a504f, 'lessons', () => {
      this.launchAfterDrop(() => this.scene.start('LessonsScene'));
    });

    this.createMenuButton(GAME_WIDTH / 2 + 175, 514, 320, 56, 0x372f2f, 0x5a504f, 'sandbox', () => {
      this.launchAfterDrop(() => this.scene.start('SandboxScene'));
    });
  }

  private makeStaticWall(x: number, y: number, w: number, h: number): void {
    const bDef = b2DefaultBodyDef();
    bDef.type = b2BodyType.b2_staticBody;
    bDef.position = toWorldPos(x, y);
    const bId = b2CreateBody(this.worldId, bDef);
    const sDef = b2DefaultShapeDef();
    sDef.friction = 0.5;
    sDef.restitution = 0.5;
    b2CreatePolygonShape(bId, sDef, b2MakeBox(toWorldSize(w * 0.5), toWorldSize(h * 0.5)));
  }

  private createMenuCard(
    x: number,
    y: number,
    w: number,
    h: number,
    fill: number,
    border: number,
    title: string,
    subtitle: string,
  ): void {
    const bDef = b2DefaultBodyDef();
    bDef.type = b2BodyType.b2_dynamicBody;
    bDef.position = toWorldPos(x, y);
    const bId = b2CreateBody(this.worldId, bDef);

    const sDef = b2DefaultShapeDef();
    sDef.density = 1.0;
    sDef.restitution = 0.35;
    b2CreatePolygonShape(bId, sDef, b2MakeRoundedBox(toWorldSize(w * 0.5), toWorldSize(h * 0.5), toWorldSize(14)));

    const cont = this.add.container(x, y);
    const g = this.add.graphics();
    // Charcoal title plate with a drop shadow, like the original TitleBox art.
    g.fillStyle(0x000000, 0.35);
    g.fillRoundedRect(-w / 2 + 6, -h / 2 + 10, w, h, 6);
    g.fillStyle(fill, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 6);
    g.lineStyle(3, border, 1);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, 6);
    g.lineStyle(1, 0xffffff, 0.08);
    g.lineBetween(-w / 2 + 6, -h / 2 + 3, w / 2 - 6, -h / 2 + 3);

    const titleTxt = this.add
      .text(0, -18, title, {
        fontFamily: 'Share Tech Mono, monospace',
        fontSize: '54px',
        color: '#e8e1df',
      })
      .setOrigin(0.5)
      .setShadow(0, 0, 'rgba(232, 220, 192, 0.55)', 14, false, true);

    const subTxt = this.add
      .text(0, 34, subtitle, {
        fontFamily: 'Share Tech Mono, monospace',
        fontSize: '17px',
        color: '#c9a89c',
      })
      .setOrigin(0.5);

    cont.add([g, titleTxt, subTxt]);
    this.items.push({ bodyId: bId, visual: cont });
  }

  private createMenuButton(
    x: number,
    y: number,
    w: number,
    h: number,
    fill: number,
    border: number,
    label: string,
    onClick: () => void,
  ): void {
    const bDef = b2DefaultBodyDef();
    bDef.type = b2BodyType.b2_dynamicBody;
    bDef.position = toWorldPos(x, y);
    const bId = b2CreateBody(this.worldId, bDef);

    const sDef = b2DefaultShapeDef();
    sDef.density = 1.0;
    sDef.restitution = 0.4;
    b2CreatePolygonShape(bId, sDef, b2MakeRoundedBox(toWorldSize(w * 0.5), toWorldSize(h * 0.5), toWorldSize(12)));

    const cont = this.add.container(x, y);
    const g = this.add.graphics();
    // Bevelled plate with a black outline, like the original "Play" button.
    g.fillStyle(0x000000, 0.4);
    g.fillRoundedRect(-w / 2 + 3, -h / 2 + 5, w, h, 4);
    g.fillStyle(fill, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 4);
    g.fillStyle(0xffffff, 0.07);
    g.fillRect(-w / 2 + 3, -h / 2 + 3, w - 6, h * 0.42);
    g.lineStyle(1.5, border, 0.9);
    g.lineBetween(-w / 2 + 4, -h / 2 + 2, w / 2 - 4, -h / 2 + 2);
    g.lineStyle(3, 0x0d0808, 1);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, 4);

    const txt = this.add
      .text(0, 0, label, {
        fontFamily: 'Share Tech Mono, monospace',
        fontSize: '22px',
        color: '#f1eeed',
      })
      .setOrigin(0.5);

    cont.add([g, txt]);
    cont.setSize(w, h);
    cont.setInteractive({ useHandCursor: true });
    cont.on('pointerover', () => cont.setScale(1.03));
    cont.on('pointerout', () => cont.setScale(1));
    cont.on('pointerdown', onClick);

    this.items.push({ bodyId: bId, visual: cont });
  }

  /**
   * Drop the whole menu, let it land and pile up on the floor, then fade into the next screen.
   * The fall used to be cut off after 0.6s, before anything had visibly moved.
   */
  private launchAfterDrop(go: () => void): void {
    if (this.transitioning) return;
    this.transitioning = true;
    for (const item of this.items) item.visual.disableInteractive().setScale(1);
    b2World_SetGravity(this.worldId, new b2Vec2(0, -38));
    for (const item of this.items) {
      b2Body_ApplyLinearImpulseToCenter(item.bodyId, new b2Vec2((Math.random() - 0.5) * 6, 3), true);
    }
    const cam = this.cameras.main;
    this.time.delayedCall(1250, () => {
      cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, go);
      cam.fadeOut(350, 0x2a1c1c);
    });
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);
    this.accumulator += dt;
    while (this.accumulator >= 1 / 60) {
      b2World_Step(this.worldId, 1 / 60, 4);
      this.accumulator -= 1 / 60;
    }

    for (const item of this.items) {
      const xf = b2Body_GetTransform(item.bodyId);
      const sp = toScreenPos(xf.p);
      item.visual.setPosition(sp.x, sp.y);
      item.visual.setRotation(toScreenAngle(xf.q));
    }
  }
}
