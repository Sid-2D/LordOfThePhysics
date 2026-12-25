import Phaser from 'phaser';
import './styles.css';
import { GAME_HEIGHT } from './physics/coords';
import { viewWidthForScreen } from './render/Viewport';
import { MenuScene } from './scenes/MenuScene';
import { LevelSelectScene } from './scenes/LevelSelectScene';
import { PlayScene } from './scenes/PlayScene';
import { LessonsScene } from './scenes/LessonsScene';
import { SandboxScene } from './scenes/SandboxScene';
import { initAnalytics } from './analytics/Analytics';

/** Phaser draws text once, so wait (briefly) for the theme's web fonts before booting. */
async function waitForFonts(): Promise<void> {
  if (!('fonts' in document)) return;
  const load = Promise.all([
    document.fonts.load('20px "Share Tech Mono"'),
    document.fonts.load('16px "Chakra Petch"'),
  ]).then(() => undefined);
  const timeout = new Promise<void>((resolve) => setTimeout(resolve, 1500));
  await Promise.race([load, timeout]).catch(() => undefined);
}

async function boot(): Promise<void> {
  initAnalytics();
  await waitForFonts();

  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent: 'phaser-root',
    // 1280 wide on landscape screens; a square 720 view on phones held upright (see Viewport.ts).
    width: viewWidthForScreen(),
    height: GAME_HEIGHT,
    backgroundColor: '#513534',
    antialias: true,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: [MenuScene, LevelSelectScene, PlayScene, LessonsScene, SandboxScene],
  };

  const game = new Phaser.Game(config);

  const portrait = window.matchMedia('(orientation: portrait) and (max-width: 900px)');
  const applyViewSize = (): void => {
    const w = viewWidthForScreen();
    if (game.scale.gameSize.width !== w) game.scale.setGameSize(w, GAME_HEIGHT);
  };
  portrait.addEventListener('change', applyViewSize);
}

void boot();
