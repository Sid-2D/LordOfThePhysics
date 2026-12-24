/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** GA4 measurement ID (G-XXXXXXXXXX). Leave unset to turn analytics off. */
  readonly VITE_GA_ID?: string;
}
