/**
 * Google Analytics 4 (gtag.js). Off unless VITE_GA_ID is set at build time,
 * e.g. `VITE_GA_ID=G-XXXXXXXXXX npm run build` or a line in `.env.local`.
 * Every call is a safe no-op when analytics is off.
 */

type GtagFn = (...args: unknown[]) => void;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: GtagFn;
  }
}

const GA_ID_PATTERN = /^G-[A-Z0-9]+$/i;

let enabled = false;

/** Returns the measurement ID if it looks valid, otherwise null. */
export function resolveMeasurementId(raw: string | undefined): string | null {
  const id = (raw ?? '').trim();
  return GA_ID_PATTERN.test(id) ? id : null;
}

/** Loads gtag.js and sends the initial page view. Call once at boot. */
export function initAnalytics(rawId: string | undefined = import.meta.env.VITE_GA_ID): boolean {
  const id = resolveMeasurementId(rawId);
  if (!id || enabled || typeof document === 'undefined') return enabled;

  window.dataLayer = window.dataLayer || [];
  // gtag.js expects the real `arguments` object, not an array.
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag('js', new Date());
  window.gtag('config', id);

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);

  enabled = true;
  return true;
}

export function isAnalyticsEnabled(): boolean {
  return enabled;
}

/** Sends a GA4 event. Does nothing when analytics is off. */
export function trackEvent(name: string, params: Record<string, string | number | boolean> = {}): void {
  if (!enabled || !window.gtag) return;
  try {
    window.gtag('event', name, params);
  } catch {
    // Analytics must never break the game.
  }
}
