import Phaser from 'phaser';

/**
 * Optional "sideways" view for phones held upright: the page is turned 90 degrees (see
 * html.sideways in styles.css) so the whole level fits, even if the phone's rotation is locked.
 */
const STORAGE_KEY = 'lotp_sideways';
const PORTRAIT_PHONE = '(orientation: portrait) and (max-width: 900px)';

let chosen = false;
try {
  chosen = window.localStorage.getItem(STORAGE_KEY) === '1';
} catch {
  // Private mode or no window (tests): start upright.
}

export function isUprightPhone(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(PORTRAIT_PHONE).matches;
}

/** True while the page is actually turned. Turning the phone itself to landscape switches it off. */
export function isSideways(): boolean {
  return chosen && isUprightPhone();
}

/** A page position on the turned canvas, as fractions (0..1) of the game's width and height. */
export function sidewaysFraction(
  pageX: number,
  pageY: number,
  rect: { top: number; right: number; width: number; height: number },
): { x: number; y: number } {
  return { x: (pageY - rect.top) / rect.height, y: (rect.right - pageX) / rect.width };
}

/** The button that switches views. It is only visible on phones held upright. */
export function makeSidewaysButton(): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'hud-btn sideways-btn';
  btn.textContent = isSideways() ? 'upright view' : 'sideways view';
  btn.addEventListener('click', () => {
    chosen = !chosen;
    try {
      window.localStorage.setItem(STORAGE_KEY, chosen ? '1' : '0');
    } catch {
      // The choice just won't be remembered.
    }
    window.dispatchEvent(new Event('sidewayschange'));
  });
  return btn;
}

export function setupSideways(game: Phaser.Game, onChange: () => void): void {
  document.getElementById('app')?.appendChild(makeSidewaysButton()).classList.add('menu-only');

  const apply = (): void => {
    document.documentElement.classList.toggle('sideways', isSideways());
    document.querySelectorAll('.sideways-btn').forEach((b) => {
      b.textContent = isSideways() ? 'upright view' : 'sideways view';
    });
    onChange();
    game.scale.refresh();
  };
  window.addEventListener('sidewayschange', apply);
  window.matchMedia(PORTRAIT_PHONE).addEventListener('change', apply);
  apply();

  setupSidewaysSliders();

  // Phaser assumes an unrotated canvas, so hand it the position it would have seen on one.
  const input = game.input;
  const transform = input.transformPointer.bind(input);
  input.transformPointer = (pointer, pageX, pageY, wasMove) => {
    if (isSideways()) {
      const f = sidewaysFraction(pageX, pageY, game.canvas.getBoundingClientRect());
      const { canvasBounds, displayScale, baseSize } = game.scale;
      pageX = canvasBounds.left + (f.x * baseSize.width) / displayScale.x;
      pageY = canvasBounds.top + (f.y * baseSize.height) / displayScale.y;
    }
    transform(pointer, pageX, pageY, wasMove);
  };
}

/**
 * Browsers ignore a drag on a horizontal slider when the finger moves vertically, which is what
 * dragging along a turned slider looks like to them. So while sideways, move the sliders here.
 */
function setupSidewaysSliders(): void {
  const THUMB = 22; // Touch handle width in styles.css
  const slider = (e: Event): HTMLInputElement | null =>
    isSideways() && e.target instanceof HTMLInputElement && e.target.type === 'range' ? e.target : null;

  const slide = (e: PointerEvent): void => {
    const el = slider(e);
    if (!el || e.buttons === 0) return;
    const rect = el.getBoundingClientRect();
    const t = Math.min(1, Math.max(0, (e.clientY - rect.top - THUMB / 2) / (rect.height - THUMB)));
    const min = Number(el.min);
    el.valueAsNumber = min + t * (Number(el.max) - min); // The browser rounds to the slider's step.
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  document.addEventListener('pointerdown', slide);
  document.addEventListener('pointermove', slide);
  // Keep the browser's own slider handling out of the way.
  document.addEventListener('touchstart', (e) => slider(e) && e.preventDefault(), { passive: false });
}
