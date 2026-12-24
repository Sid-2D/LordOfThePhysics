import { describe, expect, it } from 'vitest';
import { initAnalytics, isAnalyticsEnabled, resolveMeasurementId, trackEvent } from '../src/analytics/Analytics';

describe('analytics', () => {
  it('accepts only GA4 measurement IDs', () => {
    expect(resolveMeasurementId('G-ABC123XYZ')).toBe('G-ABC123XYZ');
    expect(resolveMeasurementId('  G-ABC123  ')).toBe('G-ABC123');
    expect(resolveMeasurementId('')).toBeNull();
    expect(resolveMeasurementId(undefined)).toBeNull();
    expect(resolveMeasurementId('UA-12345-1')).toBeNull();
  });

  it('is a no-op when no ID is configured', () => {
    expect(initAnalytics(undefined)).toBe(false);
    expect(isAnalyticsEnabled()).toBe(false);
    expect(() => trackEvent('level_start', { level_id: 'level-1' })).not.toThrow();
  });
});
