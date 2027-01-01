import { LevelDefinition, SliderRange } from '../levels/types';
import { PhysicsTelemetry } from '../physics/PhysicsWorld';
import { makeSidewaysButton } from '../render/Sideways';

export interface HudCallbacks {
  onFrictionChange: (val: number) => void;
  onRestitutionChange: (val: number) => void;
  onGravityXChange: (val: number) => void;
  onGravityYChange: (val: number) => void;
  onDampingChange: (val: number) => void;
  onGravityScaleChange: (val: number) => void;
  onTorqueHold: (direction: -1 | 0 | 1) => void;
  onMotorToggle: (triggerTag: string) => void;
  onExplode: () => void;
  onTogglePause: () => void;
  onToggleDebug: () => void;
  onToggleMute: () => void;
  onReset: () => void;
  onNextLevel: () => void;
  onBackToMenu: () => void;
  onLevelSelect: () => void;
}

export class HudOverlay {
  private root: HTMLElement;
  private level: LevelDefinition;
  private cb: HudCallbacks;

  private speedEl: HTMLElement | null = null;
  private omegaEl: HTMLElement | null = null;
  private gravArrowEl: HTMLElement | null = null;
  private timeEl: HTMLElement | null = null;
  private pauseBtn: HTMLButtonElement | null = null;
  private debugBtn: HTMLButtonElement | null = null;
  private muteBtn: HTMLButtonElement | null = null;
  private modalHost: HTMLElement | null = null;

  constructor(
    level: LevelDefinition,
    cb: HudCallbacks,
    initialDebug: boolean,
    initialMuted: boolean,
  ) {
    this.root = document.getElementById('hud-root') ?? document.body;
    this.level = level;
    this.cb = cb;
    this.render(initialDebug, initialMuted);
  }

  destroy(): void {
    this.root.innerHTML = '';
  }

  private render(initialDebug: boolean, initialMuted: boolean): void {
    this.root.innerHTML = '';

    // Top bar
    const top = document.createElement('div');
    top.className = 'hud-top';

    const leftPill = document.createElement('div');
    leftPill.className = 'hud-pill hud-interactive';
    leftPill.innerHTML = `
      <div class="hud-title-group">
        <span class="hud-level-tag">chapter ${this.level.chapter} · level ${this.level.number}</span>
        <span class="hud-level-name">${this.level.title}</span>
      </div>
      ${this.level.newFeatureTag ? `<span class="hud-feature-badge">${this.level.newFeatureTag}</span>` : ''}
    `;

    const rightWrap = document.createElement('div');
    rightWrap.className = 'hud-actions hud-interactive';

    const telemetryPill = document.createElement('div');
    telemetryPill.className = 'hud-pill hud-telemetry';
    telemetryPill.innerHTML = `
      <span>v: <strong data-speed>0.0</strong> m/s</span>
      <span>ω: <strong data-omega>0.0</strong> rad/s</span>
      <span>t: <strong data-time>0.0</strong>s</span>
    `;
    this.speedEl = telemetryPill.querySelector('[data-speed]');
    this.omegaEl = telemetryPill.querySelector('[data-omega]');
    this.timeEl = telemetryPill.querySelector('[data-time]');
    rightWrap.appendChild(telemetryPill);

    if (this.level.controls.allowPausePlan !== false) {
      this.pauseBtn = this.makeBtn('❚❚ plan', () => this.cb.onTogglePause());
      rightWrap.appendChild(this.pauseBtn);
    }

    this.debugBtn = this.makeBtn('vectors (V)', () => this.cb.onToggleDebug());
    if (initialDebug) this.debugBtn.classList.add('active');
    rightWrap.appendChild(this.debugBtn);

    const hintBtn = this.makeBtn('hint', () => this.showHintModal());
    rightWrap.appendChild(hintBtn);

    this.muteBtn = this.makeBtn(initialMuted ? 'sound off' : 'sound on', () => this.cb.onToggleMute());
    rightWrap.appendChild(this.muteBtn);

    rightWrap.appendChild(this.makeBtn('↻ reset', () => this.cb.onReset(), 'warn'));
    rightWrap.appendChild(this.makeBtn('levels', () => this.cb.onLevelSelect()));
    rightWrap.appendChild(this.makeBtn('menu', () => this.cb.onBackToMenu()));
    rightWrap.appendChild(makeSidewaysButton());

    top.appendChild(leftPill);
    top.appendChild(rightWrap);

    // Objective pill
    const objBanner = document.createElement('div');
    objBanner.className = 'hud-objective-banner';
    const isBadGoal = this.level.winCondition === 'bad_stopped_before_target';
    objBanner.innerHTML = `
      <span class="hud-dot ${isBadGoal ? 'bad' : ''}"></span>
      <span>${this.level.objectiveText}</span>
    `;

    // Bottom Dock
    const bottom = document.createElement('div');
    bottom.className = 'hud-bottom';

    const dock = document.createElement('div');
    dock.className = 'hud-dock hud-interactive';

    const c = this.level.controls;
    if (c.friction) {
      dock.appendChild(this.makeSlider('Friction (μ)', c.friction, (v) => v.toFixed(2), this.cb.onFrictionChange));
    }
    if (c.restitution) {
      dock.appendChild(this.makeSlider('Bounciness (e)', c.restitution, (v) => v.toFixed(2), this.cb.onRestitutionChange));
    }
    if (c.gravityX) {
      dock.appendChild(this.makeSlider('Gravity X', c.gravityX, (v) => `${v.toFixed(1)} m/s²`, this.cb.onGravityXChange));
    }
    if (c.gravityY) {
      dock.appendChild(this.makeSlider('Gravity Y', c.gravityY, (v) => `${v.toFixed(1)} m/s²`, this.cb.onGravityYChange));
    }
    if (c.damping) {
      dock.appendChild(this.makeSlider('Air Drag', c.damping, (v) => v.toFixed(2), this.cb.onDampingChange));
    }
    if (c.gravityScale) {
      dock.appendChild(this.makeSlider('Mass Gravity ×', c.gravityScale, (v) => `${v.toFixed(1)}×`, this.cb.onGravityScaleChange));
    }

    if (c.gravityX || c.gravityY || c.gravityScale) {
      const compass = document.createElement('div');
      compass.className = 'gravity-compass';
      compass.title = 'Live Gravity Vector';
      const arrow = document.createElement('div');
      arrow.className = 'gravity-arrow';
      this.gravArrowEl = arrow;
      compass.appendChild(arrow);
      dock.appendChild(compass);
    }

    const actionPad = document.createElement('div');
    actionPad.className = 'action-pad';

    if (c.torque) {
      const ccw = this.makeBtn('↺ spin left (A)', () => {});
      const cw = this.makeBtn('↻ spin right (D)', () => {});
      ccw.classList.add('primary');
      cw.classList.add('primary');
      const bindHold = (btn: HTMLButtonElement, dir: -1 | 1): void => {
        btn.addEventListener('pointerdown', () => this.cb.onTorqueHold(dir));
        btn.addEventListener('pointerup', () => this.cb.onTorqueHold(0));
        btn.addEventListener('pointerleave', () => this.cb.onTorqueHold(0));
        btn.addEventListener('pointercancel', () => this.cb.onTorqueHold(0));
      };
      bindHold(ccw, -1);
      bindHold(cw, 1);
      actionPad.appendChild(ccw);
      actionPad.appendChild(cw);
    }

    if (c.motorToggle) {
      const tag = c.motorToggle.triggerTag;
      const mBtn = this.makeBtn(`${c.motorToggle.label} (F)`, () => this.cb.onMotorToggle(tag), 'primary');
      actionPad.appendChild(mBtn);
    }

    if (c.explodeButton) {
      const eBtn = this.makeBtn(`${c.explodeButton.label} (E)`, () => this.cb.onExplode(), 'danger');
      actionPad.appendChild(eBtn);
    }

    if (actionPad.childElementCount > 0) {
      dock.appendChild(actionPad);
    }

    bottom.appendChild(dock);

    this.modalHost = document.createElement('div');
    // Keep the modal host out of #hud-root's space-between flex flow; otherwise the
    // empty host becomes a 4th flex item and pushes the control dock up mid-screen.
    this.modalHost.className = 'hud-modal-host';
    this.root.append(top, objBanner, bottom, this.modalHost);
  }

  private makeBtn(text: string, onClick: () => void, variant?: 'primary' | 'warn' | 'danger'): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `hud-btn${variant ? ` ${variant}` : ''}`;
    btn.textContent = text;
    btn.addEventListener('click', () => {
      // Drop focus so a later Space/Enter press doesn't re-activate this button
      // on top of the game's own keyboard shortcut (e.g. Plan toggling twice).
      btn.blur();
      onClick();
    });
    return btn;
  }

  private makeSlider(
    label: string,
    range: SliderRange,
    format: (v: number) => string,
    onChange: (v: number) => void,
  ): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = 'slider-control';

    const header = document.createElement('div');
    header.className = 'slider-header';
    const lbl = document.createElement('span');
    lbl.className = 'slider-label';
    lbl.textContent = label;
    const valEl = document.createElement('span');
    valEl.className = 'slider-val';
    valEl.textContent = format(range.initial);
    header.append(lbl, valEl);

    const input = document.createElement('input');
    input.type = 'range';
    input.className = 'physics-range';
    input.min = String(range.min);
    input.max = String(range.max);
    input.step = String(range.step ?? 0.05);
    input.value = String(range.initial);
    input.addEventListener('input', () => {
      const v = Number(input.value);
      valEl.textContent = format(v);
      onChange(v);
    });

    wrap.append(header, input);
    return wrap;
  }

  updateTelemetry(t: PhysicsTelemetry, paused: boolean, debugOn: boolean, muted: boolean): void {
    if (this.speedEl) this.speedEl.textContent = t.primarySpeed.toFixed(1);
    if (this.omegaEl) this.omegaEl.textContent = t.primaryAngularVel.toFixed(1);
    if (this.timeEl) this.timeEl.textContent = t.elapsedSec.toFixed(1);

    if (this.gravArrowEl) {
      const mag = Math.hypot(t.gravityX, t.gravityY);
      if (mag < 0.05) {
        this.gravArrowEl.style.opacity = '0.25';
      } else {
        this.gravArrowEl.style.opacity = '1';
        const deg = (Math.atan2(-t.gravityX, t.gravityY) * 180) / Math.PI;
        this.gravArrowEl.style.transform = `rotate(${deg}deg)`;
      }
    }

    if (this.pauseBtn) {
      this.pauseBtn.textContent = paused ? '▶ simulate' : '❚❚ plan';
      this.pauseBtn.classList.toggle('active', paused);
    }
    if (this.debugBtn) {
      this.debugBtn.classList.toggle('active', debugOn);
    }
    if (this.muteBtn) {
      this.muteBtn.textContent = muted ? 'sound off' : 'sound on';
    }
  }

  showHintModal(): void {
    if (!this.modalHost) return;
    this.modalHost.innerHTML = `
      <div class="hud-modal-backdrop">
        <div class="hud-modal">
          <h2>hint</h2>
          <p>${this.level.hint}</p>
          <div class="modal-actions">
            <button type="button" class="hud-btn primary" data-close>got it</button>
          </div>
        </div>
      </div>
    `;
    this.modalHost.querySelector('[data-close]')?.addEventListener('click', () => {
      if (this.modalHost) this.modalHost.innerHTML = '';
    });
  }

  showWinModal(stars: number, timeSec: number, hasNext: boolean): void {
    if (!this.modalHost) return;
    const starHtml = [1, 2, 3]
      .map((i) => `<span class="${i <= stars ? 'star-on' : 'star-off'}">★</span>`)
      .join('');

    this.modalHost.innerHTML = `
      <div class="hud-modal-backdrop">
        <div class="hud-modal">
          <h2 class="win">level complete</h2>
          <div class="star-row">${starHtml}</div>
          <p>${this.level.subtitle}<br/>Time: <strong>${timeSec.toFixed(1)}s</strong> (Par ${this.level.parTime}s)</p>
          <div class="modal-actions">
            ${hasNext ? '<button type="button" class="hud-btn primary" data-next>next level →</button>' : ''}
            <button type="button" class="hud-btn" data-retry>replay</button>
            <button type="button" class="hud-btn" data-select>level select</button>
          </div>
        </div>
      </div>
    `;
    this.modalHost.querySelector('[data-next]')?.addEventListener('click', () => this.cb.onNextLevel());
    this.modalHost.querySelector('[data-retry]')?.addEventListener('click', () => this.cb.onReset());
    this.modalHost.querySelector('[data-select]')?.addEventListener('click', () => this.cb.onLevelSelect());
  }

  showFailModal(reason: string): void {
    if (!this.modalHost) return;
    this.modalHost.innerHTML = `
      <div class="hud-modal-backdrop">
        <div class="hud-modal">
          <h2 class="fail">simulation failed</h2>
          <p>${reason}</p>
          <div class="modal-actions">
            <button type="button" class="hud-btn primary" data-retry>↻ try again</button>
            <button type="button" class="hud-btn" data-hint>hint</button>
            <button type="button" class="hud-btn" data-select>level select</button>
          </div>
        </div>
      </div>
    `;
    this.modalHost.querySelector('[data-retry]')?.addEventListener('click', () => this.cb.onReset());
    this.modalHost.querySelector('[data-hint]')?.addEventListener('click', () => this.showHintModal());
    this.modalHost.querySelector('[data-select]')?.addEventListener('click', () => this.cb.onLevelSelect());
  }
}
