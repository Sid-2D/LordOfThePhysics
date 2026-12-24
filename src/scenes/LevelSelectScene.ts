import Phaser from 'phaser';
import { ALL_LEVELS, CHAPTERS } from '../levels/allLevels';
import { ProgressStore } from '../state/ProgressStore';
import { GAME_HEIGHT, GAME_WIDTH } from '../physics/coords';
import { ViewportController } from '../render/Viewport';

export class LevelSelectScene extends Phaser.Scene {
  private selectedChapter = 1;

  constructor() {
    super('LevelSelectScene');
  }

  create(): void {
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x513534, 0x513534, 0x2e1d1d, 0x2e1d1d, 1);
    bg.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    new ViewportController(this);

    this.renderDomOverlay();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      const root = document.getElementById('hud-root');
      if (root) root.innerHTML = '';
    });
  }

  private renderDomOverlay(): void {
    const root = document.getElementById('hud-root');
    if (!root) return;

    const totalStars = ProgressStore.getTotalStars();
    const maxStars = ALL_LEVELS.length * 3;
    const chapterLevels = ALL_LEVELS.filter((l) => l.chapter === this.selectedChapter);
    const activeChapter = CHAPTERS.find((c) => c.chapter === this.selectedChapter)!;

    root.innerHTML = `
      <div class="hud-top">
        <div class="hud-pill hud-interactive">
          <div class="hud-title-group">
            <span class="hud-level-tag">campaign</span>
            <span class="hud-level-name">level select · ★ ${totalStars} / ${maxStars}</span>
          </div>
        </div>
        <div class="hud-actions hud-interactive">
          <button type="button" class="hud-btn" data-lessons>lessons</button>
          <button type="button" class="hud-btn" data-sandbox>sandbox</button>
          <button type="button" class="hud-btn primary" data-menu>← main menu</button>
        </div>
      </div>

      <div class="hud-interactive level-select-body">
        <div class="chapter-tabs">
          ${CHAPTERS.map(
            (ch) => `
            <button type="button" class="hud-btn ${ch.chapter === this.selectedChapter ? 'active' : ''}" data-chapter="${ch.chapter}">
              <span style="color:${ch.color};">ch ${ch.chapter}</span>
              <span>${ch.name}</span>
            </button>
          `,
          ).join('')}
        </div>

        <div class="chapter-blurb">
          <strong>chapter ${activeChapter.chapter}: ${activeChapter.name}</strong>
          · ${activeChapter.tagline}
        </div>

        <div class="level-grid">
          ${chapterLevels
            .map((lvl) => {
              const rec = ProgressStore.getRecord(lvl.id);
              const stars = [1, 2, 3]
                .map((s) => `<span class="${s <= rec.stars ? 'star-on' : 'star-off'}">★</span>`)
                .join('');
              return `
                <button type="button" class="level-card${rec.completed ? ' done' : ''}" data-level="${lvl.id}">
                  <div>
                    <div class="lc-head">
                      <span class="lc-num">level ${lvl.number}</span>
                      <span>${stars}</span>
                    </div>
                    <div class="lc-title">${lvl.title}</div>
                    <div class="lc-sub">${lvl.subtitle}</div>
                  </div>
                  <div class="lc-foot">
                    ${
                      lvl.newFeatureTag
                        ? `<span class="hud-feature-badge">${lvl.newFeatureTag}</span>`
                        : `<span class="lc-classic">classic</span>`
                    }
                    ${rec.bestTimeSec !== null ? `<span class="lc-time">${rec.bestTimeSec.toFixed(1)}s</span>` : ''}
                  </div>
                </button>
              `;
            })
            .join('')}
        </div>
      </div>

      <div class="hud-objective-banner">
        All 25 levels unlocked · finish fast with zero resets for ★★★
      </div>
    `;

    root.querySelector('[data-menu]')?.addEventListener('click', () => this.scene.start('MenuScene'));
    root.querySelector('[data-lessons]')?.addEventListener('click', () => this.scene.start('LessonsScene'));
    root.querySelector('[data-sandbox]')?.addEventListener('click', () => this.scene.start('SandboxScene'));

    root.querySelectorAll<HTMLElement>('[data-chapter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedChapter = Number(btn.dataset.chapter);
        this.renderDomOverlay();
      });
    });

    root.querySelectorAll<HTMLElement>('[data-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const levelId = btn.dataset.level;
        if (levelId) this.scene.start('PlayScene', { levelId });
      });
    });
  }
}
